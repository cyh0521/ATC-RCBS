const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const { test } = require('node:test');

const read = name => fs.readFileSync(path.resolve(__dirname, '..', name), 'utf8');
const site = read('js/airport-site.js');
const geometry = read('js/airport-geometry-runtime.js');
const context = vm.createContext({});
vm.runInContext([
 site.slice(0, site.indexOf('const siteGroups')),
 site.slice(site.indexOf('function linkHoldZ')),
 read('viewer/exterior.js').match(/const KINMEN_TERMINAL_LAYOUT=.*;/)[0],
 geometry.match(/const landingGearSpecs=\{[\s\S]*?\n\};/)[0],
 read('js/airport-session.js'),
 `globalThis.fixture = () => {
  const game = new AirportSession();
  const flight = game.planes[0];
  game.planes = [flight];
  game.time = 100;
  game.runMissionEvents = () => {};
  game.note = () => {};
  game.pendingRadio = [];
  game.seat = 'GND';
  flight.reported = true;
  flight.busy = 0;
  for (const key in game.chBusy) game.chBusy[key] = 0;
  flight.rwy = '06';
  flight.holdName = 'D';
  flight.holdX = D;
  const last = game.actionLegs(flight, 'taxiD').at(-1);
  flight.position = [...last[0]];
  game.route(flight, 'taxi', [[last[0], .02]]);
  return { game, flight };
 };`
].join('\n'), context);

function enterRunway(game, flight) {
 game.seat = 'TWR';
 flight.owner = flight.radio = 'TWR';
 for (let i = 0; i < 200 && game.isChannelBusy('TWR', flight); i++) game.tick(.25);
 assert.equal(game.issue('lineup'), true);
 const position = [...flight.position];
 for (let i = 0; i < 600 && flight.phase !== 'lined'; i++) game.tick(.25);
 assert.notDeepEqual([...flight.position], position);
 assert.equal(flight.phase, 'lined');
 assert.equal(flight.held, false);
 assert.ok(game.actions(flight).some(([key]) => key === 'takeoff'));
}

test('AE102 reaches runway 06 and offers takeoff after normal D entry', () => {
 const { game, flight } = context.fixture();
 game.tick(.05);
 enterRunway(game, flight);
});

test('late ground hold cannot freeze AE102 after it reaches D', () => {
 const { game, flight } = context.fixture();
 assert.equal(game.issue('holdGround'), true);
 game.tick(.05);
 assert.equal(flight.phase, 'hold');
 game.tick(15);
 assert.equal(flight.held, false);
 enterRunway(game, flight);
});

test('runway clearance clears a stale ground hold flag', () => {
 const { game, flight } = context.fixture();
 game.tick(.05);
 flight.held = true;
 enterRunway(game, flight);
});

test('ground hold still stops an aircraft during an unfinished taxi leg', () => {
 const { game, flight } = context.fixture();
 flight.path[0].duration = 120;
 assert.equal(game.issue('holdGround'), true);
 game.tick(15);
 assert.equal(flight.phase, 'taxi');
 assert.equal(flight.held, true);
 assert.ok(game.actions(flight).some(([key]) => key === 'resumeGround'));
});

test('mission 01 AE102 completes clearance, pushback, N-D, handoff, backtrack and takeoff', () => {
 context.window = {};
 vm.runInContext(read('js/fleet-variants.js'), context);
 vm.runInContext(read('missions/introductory.js'), context);
 context.missionUnderTest = context.window.ATC_MISSION;
 const game = vm.runInContext('new AirportSession(missionUnderTest)', context);
 const flight = game.planes[0];
 const waitFor = predicate => {
  for (let i = 0; i < 8000; i++) {
   assert.equal(game.done, false, game.crash || 'mission ended prematurely');
   if (predicate()) return;
   game.tick(.1);
  }
  assert.fail('Timeout at ' + flight.phase);
 };
 const issue = key => {
  game.seat = flight.handoff?.to || flight.owner;
  waitFor(() => !game.isChannelBusy(game.seat, flight));
  assert.ok(game.actions(flight).some(([id]) => id === key), key + ' offered');
  assert.equal(game.issue(key), true);
 };
 waitFor(() => flight.reported);
 issue('clearance');
 issue('push06');
 waitFor(() => flight.phase === 'ready');
 issue('taxiD');
 waitFor(() => flight.phase === 'hold');
 assert.equal(flight.holdName, 'D');
 issue('offer');
 waitFor(() => !flight.handoff && flight.owner === 'TWR');
 issue('lineup');
 assert.equal(flight.phase, 'backtrack');
 waitFor(() => !game.isChannelBusy('TWR', flight));
 assert.ok(game.actions(flight).some(([key]) => key === 'takeoff'));
 waitFor(() => flight.phase === 'lined');
 issue('takeoff');
 waitFor(() => flight.phase === 'air');
 assert.equal(flight.held, false);
});
