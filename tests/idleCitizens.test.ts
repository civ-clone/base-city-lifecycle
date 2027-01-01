import * as jobs from '../lib/assignWorkers';
import AvailableSpecialistRegistry from '@civ-clone/core-city/AvailableSpecialistRegistry';
import CanBeWorked from '@civ-clone/core-city/Rules/CanBeWorked';
import CitizensIdle from '../Rules/CitizensIdle';
import FreeSpecialists from '../Rules/FreeSpecialists';
import City from '@civ-clone/core-city/City';
import Criterion from '@civ-clone/core-rule/Criterion';
import Effect from '@civ-clone/core-rule/Effect';
import RuleRegistry from '@civ-clone/core-rule/RuleRegistry';
import Specialist from '@civ-clone/core-city/Specialist';
import SpecialistLimit from '../Rules/SpecialistLimit';
import SpecialistRegistry from '@civ-clone/core-city/SpecialistRegistry';
import WorkedTile from '@civ-clone/core-city/WorkedTile';
import WorkedTileRegistry from '@civ-clone/core-city/WorkedTileRegistry';
import { expect } from 'chai';

class Citizen extends Specialist {}
class Scientist extends Specialist {}
class Priest extends Specialist {}

// A city of `size` with `worth.length` tiles besides its own, each worth what `worth` says.
const found = (size: number, ...worth: number[]) => {
  const rules = new RuleRegistry(),
    specialists = new SpecialistRegistry(),
    available = new AvailableSpecialistRegistry(),
    worked = new WorkedTileRegistry(rules),
    player = { name: 'player' },
    centre = { name: 'centre', score: () => 99, x: () => 0, y: () => 0 },
    tiles = worth.map((value, index) => ({
      name: `worth ${value}`,
      score: () => value,
      x: () => index + 1,
      y: () => 0,
    })),
    all = [centre, ...tiles] as any[],
    growth = { city: (): any => city, size: () => size },
    city: any = {
      name: 'city',
      player: () => player,
      ruleRegistry: () => rules,
      tile: () => centre,
      tileYieldRules: () => [],
      tiles: () => ({
        entries: () => [...all],
        includes: (tile: unknown) => all.includes(tile),
      }),
      tilesWorked: () => ({
        entries: () => worked.getByCity(city).map((job) => job.tile()),
        yields: () => [],
      }),
    },
    worlds = { getByPlayer: () => ({ includes: () => true }) } as any,
    growths = { getByCity: () => growth } as any;

  rules.register(
    new CanBeWorked(new Effect((tile) => worked.getByTile(tile) === null))
  );
  available.register(Citizen, Scientist, Priest);
  worked.register(new WorkedTile(centre as any, city));

  const registries = [worlds, growths, worked, specialists, available] as const;

  return {
    city: city as City,
    tiles: tiles as any[],
    rules,
    resize: (to: number): void => {
      size = to;
    },
    limit: (Type: typeof Specialist, most: number): void =>
      rules.register(
        new SpecialistLimit(
          new Criterion((_: City, Asked: typeof Specialist) => Asked === Type),
          new Effect(() => most)
        )
      ),
    idle: (count: () => number): void =>
      rules.register(new CitizensIdle(new Effect(count))),
    free: (count: () => number): void =>
      rules.register(new FreeSpecialists(new Effect(count))),
    grow: () => jobs.assignWorker(city, ...registries),
    assign: () => jobs.assignWorkers(city, ...registries),
    click: (tile: any) => jobs.changeWorkedTile(city, tile, ...registries),
    assignBy: (given: RuleRegistry) =>
      jobs.assignWorkers(city, ...registries, given),
    assignOne: () => jobs.assignWorker(city, ...registries),
    settleBy: (given: RuleRegistry) =>
      jobs.settleCitizens(city, ...registries, given),
    settle: () => jobs.settleCitizens(city, ...registries),
    add: () => jobs.addSpecialist(city, specialists, available),
    change: (specialist: Specialist) =>
      jobs.changeSpecialist(specialist, specialists, available),
    working: () =>
      worked
        .getByCity(city)
        .map((job) => (job.tile() as any).name)
        .filter((name) => name !== 'centre'),
    kinds: () =>
      specialists.getByCity(city).map((each) => each.constructor.name),
    register: (...added: Specialist[]) => specialists.register(...added),
    specialists: () => specialists.getByCity(city),
  };
};

describe('CitizensIdle', (): void => {
  it('should leave everybody at work with no rule', (): void => {
    const { assign, kinds, working } = found(3, 5, 4);

    assign();
    expect(working()).to.eql(['worth 5', 'worth 4']);
    expect(kinds()).to.eql(['Citizen']);
  });

  it('should keep those who won’t work out of every job', (): void => {
    const { assign, idle, kinds, working } = found(4, 5, 4, 3);

    idle(() => 1);
    idle(() => 1);
    assign();
    expect(working()).to.eql(['worth 5', 'worth 4']);
    expect(kinds()).to.eql([]);
  });

  it('should take the worst jobs from those who stop, and find some when they start', (): void => {
    let angry = 0;

    const { add, assign, city, idle, kinds, resize, settle, working } = found(
      3,
      3,
      5,
      4
    );

    idle(() => angry);
    assign();
    resize(4);
    add();
    expect(kinds()).to.eql(['Citizen']);

    angry = 2;
    settle();
    // A specialist goes before anybody who works the land.
    expect(kinds()).to.eql([]);
    expect(working()).to.have.members(['worth 5', 'worth 4']);

    // More than there are of them is all of them.
    angry = 9;
    expect(jobs.workingCitizens(city, { size: () => 4 } as any)).to.equal(0);
    settle();
    expect(working()).to.eql([]);

    angry = 0;
    settle();
    expect(working()).to.have.members(['worth 5', 'worth 4', 'worth 3']);
    expect(kinds()).to.eql(['Citizen']);
  });

  it('should not be put to work by a click', (): void => {
    const { assign, click, idle, tiles, working } = found(2, 5, 4, 3);

    idle(() => 1);
    assign();
    expect(working()).to.eql(['worth 5']);
    // As with any city whose citizens all work already, it sends them where they're best again.
    expect(click(tiles[1])).to.equal('reassigned');
    expect(working()).to.eql(['worth 5']);
  });
});

describe('CitizensIdle, asked', (): void => {
  it('should add up every answer before it is held to the city’s size', (): void => {
    const { city, idle } = found(4),
      growth = { size: () => 4 } as any;

    idle(() => 9);
    expect(jobs.workingCitizens(city, growth)).to.equal(0);
    idle(() => -7);
    expect(jobs.workingCitizens(city, growth)).to.equal(2);
    idle(() => -7);
    expect(jobs.workingCitizens(city, growth)).to.equal(4);
  });

  it('should be asked of the rules it’s given, not the city’s own', (): void => {
    const { assignBy, city, kinds, rules, settleBy, working } = found(3, 5, 4),
      given = new RuleRegistry();

    rules.register(new CitizensIdle(new Effect(() => 3)));
    given.register(
      new CitizensIdle(new Effect(() => 1)),
      new SpecialistLimit(
        new Criterion((_: City, Asked: typeof Specialist) => Asked === Citizen),
        new Effect(() => 0)
      )
    );
    assignBy(given);
    expect(working()).to.eql(['worth 5', 'worth 4']);
    settleBy(given);
    expect(working()).to.eql(['worth 5', 'worth 4']);
    expect(jobs.reduceWorkers(city, { size: () => 3 } as any, given)).to.eql(
      []
    );

    given.unregister(given.get(CitizensIdle)[0]);
    settleBy(given);
    expect(kinds()).to.eql(['Scientist']);
  });

  it('should have one more placed only if somebody who’d work has nothing to do', (): void => {
    const { assignOne, idle, working } = found(2, 5, 4);

    idle(() => 1);
    assignOne();
    assignOne();
    expect(working()).to.eql(['worth 5']);
  });
});

describe('SpecialistLimit', (): void => {
  it('should make no more of a kind than there’s room for', (): void => {
    const { add, kinds, limit } = found(5);

    limit(Citizen, 1);
    limit(Scientist, 2);
    limit(Scientist, 1);
    add();
    add();
    add();
    expect(kinds()).to.eql(['Citizen', 'Scientist', 'Priest']);
    limit(Priest, 1);
    expect(add()).to.equal(null);
  });

  it('should be passed over as a specialist is changed', (): void => {
    const { add, change, kinds, limit, specialists } = found(5);

    limit(Scientist, 1);
    add();
    change(specialists()[0]);
    add();
    expect(kinds()).to.have.members(['Scientist', 'Citizen']);

    // No room for a second Scientist...
    change(specialists().find((each) => each instanceof Citizen)!);
    expect(kinds()).to.have.members(['Scientist', 'Priest']);
    // ...though the one there is goes on to the next kind from its own.
    change(specialists().find((each) => each instanceof Scientist)!);
    expect(kinds()).to.have.members(['Priest', 'Priest']);
  });

  it('should find another job for those there’s no longer room for', (): void => {
    let room = 2;

    const { add, change, kinds, rules, settle, specialists } = found(3);

    rules.register(
      new SpecialistLimit(
        new Criterion(
          (_: City, Asked: typeof Specialist) => Asked === Scientist
        ),
        new Effect(() => room)
      )
    );
    [1, 2].forEach(() => change(add()!));
    settle();
    expect(kinds()).to.have.members(['Scientist', 'Scientist', 'Citizen']);

    room = 1;
    settle();
    expect(kinds()).to.have.members(['Scientist', 'Citizen', 'Citizen']);
    expect(specialists().length).to.equal(3);
  });

  it('should have a click put to work first who there’s no room for', (): void => {
    let room = 1;

    const { add, change, click, kinds, rules, tiles } = found(2, 5);

    rules.register(
      new SpecialistLimit(
        new Criterion((_: City, Asked: typeof Specialist) => Asked === Priest),
        new Effect(() => room)
      )
    );
    add();
    change(change(add()!));
    expect(kinds()).to.have.members(['Citizen', 'Priest']);
    room = 0;
    expect(click(tiles[0])).to.equal('added');
    expect(kinds()).to.eql(['Citizen']);
  });

  it('should count just the kind, and leave one as they are with every kind full', (): void => {
    class Scholar extends Scientist {}

    const { city, limit, kinds, register, settle } = found(2);

    limit(Scientist, 1);
    register(new Scholar(city), new Scientist(city));
    settle();
    expect(kinds()).to.have.members(['Scholar', 'Scientist']);

    limit(Citizen, 0);
    limit(Scientist, 0);
    limit(Priest, 0);
    settle();
    expect(kinds()).to.have.members(['Scholar', 'Scientist']);
  });
});

describe('FreeSpecialists', (): void => {
  it('should have them besides whoever works the land', (): void => {
    const { assign, free, kinds, limit, settle, working } = found(2, 5, 4, 3);
    let count = 2;

    limit(Citizen, 1);
    free(() => count);
    assign();
    expect(working()).to.eql(['worth 5', 'worth 4']);
    expect(kinds()).to.eql(['Citizen', 'Scientist']);

    // Nobody leaves the land for them as they go.
    count = 1;
    settle();
    expect(working()).lengthOf(2);
    expect(kinds()).lengthOf(1);
    count = -3;
    settle();
    expect(working()).lengthOf(2);
    expect(kinds()).to.eql([]);
  });

  it('should be what those with no land to work add to', (): void => {
    const { assign, free, kinds, working } = found(3, 5);

    free(() => 1);
    assign();
    expect(working()).to.eql(['worth 5']);
    expect(kinds()).lengthOf(3);
  });

  it('should be there whoever won’t work, and however the city grows and shrinks', (): void => {
    const { assign, free, grow, idle, kinds, resize, settle, working } = found(
      1,
      5,
      4,
      3
    );
    let angry = 0;

    idle(() => angry);
    free(() => 1);
    assign();
    resize(2);
    grow();
    // There's nobody more to put to work.
    grow();
    expect([working().length, kinds().length]).to.eql([2, 1]);
    angry = 2;
    settle();
    expect([working().length, kinds().length]).to.eql([0, 1]);
    angry = 0;
    settle();
    resize(1);
    settle();
    expect([working().length, kinds().length]).to.eql([1, 1]);
  });

  it('should take a citizen from the land for each more, and give the land one back', (): void => {
    const { assign, click, free, kinds, tiles, working } = found(2, 5, 4, 3);

    free(() => 1);
    assign();
    expect(click(tiles[0])).to.equal('removed');
    expect([working(), kinds().length]).to.eql([['worth 4'], 2]);
    expect(click(tiles[2])).to.equal('added');
    expect([working().length, kinds().length]).to.eql([2, 1]);
    expect(click(tiles[0])).to.equal('reassigned');
    expect(working()).to.eql(['worth 5', 'worth 4']);
    expect(kinds()).lengthOf(1);
  });
});
