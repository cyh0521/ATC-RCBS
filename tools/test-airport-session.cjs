const projectRoot=require('node:path').resolve(__dirname,'..');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');

const source = fs.readFileSync(path.join(projectRoot, 'js', 'airport-session.js'), 'utf8');
const Session = vm.runInNewContext(source + '\nAirportSession');

test('default pace grants 68 wall-clock seconds for the taxi to D and freezes on pause', () => {
  const game = new Session();
  command(game, 'GND', 0, 'taxi');
  game.advance(40);
  const before = game.planes[0].heading;
  game.advance(8);
  assert.ok(Math.abs(game.planes[0].heading-before) > .1);
  game.paused = true;
  game.advance(300);
  assert.equal(game.time, 12);
  game.paused = false;
  game.advance(20);
  assert.equal(game.planes[0].phase, 'hold');
  game.rate = .5;
  game.advance(10);
  assert.equal(game.time, 22);
});

function command(game, seat, index, action) {
  game.seat = seat;
  game.selected = index;
  assert.ok(game.issue(action), [seat, game.planes[index].phase, action].join(' '));
}

function transfer(game, index, to) {
  const plane = game.planes[index];
  const from = plane.owner;
  const clearance = plane.last;
  command(game, from, index, 'offer');
  const freq = {GND:'126.2', TWR:'118.0', APP:'124.6'}[to];
  const [instruction, readback] = game.events.slice(-2);
  assert.ok(instruction.channel === from && instruction.who === from && instruction.text.includes(freq));
  assert.ok(readback.channel === from && readback.who === plane.id && readback.text.includes(freq));
  assert.equal(game.issue('offer'), false);
  assert.equal(plane.owner, from);
  assert.equal(plane.radio, from);
  game.seat = to;
  assert.equal(game.issue('assume'), false);
  game.tick(2);
  assert.equal(plane.radio, to);
  assert.equal(plane.owner, from);
  assert.equal(plane.last, clearance);
  command(game, to, index, 'assume');
  assert.equal(plane.owner, to);
}

function start() {
  const game = new Session();
  command(game, 'GND', 0, 'taxi');
  command(game, 'APP', 1, 'ils');
  game.tick(17);
  transfer(game, 0, 'TWR');
  return game;
}

function park(game, gate) {
  const plane = game.planes[1];
  game.tick(game.eta(plane));
  assert.equal(plane.phase, 'roll');
  game.tick(game.eta(plane));
  assert.equal(plane.phase, 'exit');
  assert.equal(game.runway, plane.id);
  game.tick(game.eta(plane));
  assert.ok(plane.position[1] < 445);
  assert.equal(game.runway, null);
  transfer(game, 1, 'GND');
  command(game, 'GND', 1, gate);
  game.tick(game.eta(plane));
  assert.equal(plane.phase, 'parked');
}

function depart(game) {
  command(game, 'TWR', 0, 'backtrack');
  assert.equal(game.runway, 'AE102');
  assert.equal(game.issue('takeoff'), false);
  game.tick(34);
  command(game, 'TWR', 0, 'takeoff');
  game.tick(15);
  transfer(game, 0, 'APP');
  command(game, 'APP', 0, 'release');
  game.tick(1);
}

test('departure first, then landing via B to stand 3', () => {
  const game = start();
  depart(game);
  transfer(game, 1, 'TWR');
  command(game, 'TWR', 1, 'land');
  park(game, 'stand3');
  assert.equal(game.done, true);
  assert.equal(game.misses, 0);
});

test('landing clearance reserves the runway until the aircraft clears exit A', () => {
  const game = start();
  game.tick(40);
  transfer(game, 1, 'TWR');
  command(game, 'TWR', 1, 'landA');
  game.selected = 0;
  assert.equal(game.issue('backtrack'), false);
  park(game, 'stand4');
  depart(game);
  assert.equal(game.done, true);
});

test('late arrival transfer is cancelled on go-around and can be retried', () => {
  const game = start();
  game.tick(84.5);
  command(game, 'APP', 1, 'offer');
  game.tick(0.5);
  const inbound = game.planes[1];
  assert.equal(inbound.phase, 'missed');
  assert.equal(inbound.handoff, null);
  assert.equal(game.misses, 1);
  game.tick(game.eta(inbound));
  command(game, 'APP', 1, 'ils');
  game.tick(30);
  transfer(game, 1, 'TWR');
  command(game, 'TWR', 1, 'missed');
  game.tick(2);
  transfer(game, 1, 'APP');
  game.tick(game.eta(inbound));
  assert.equal(inbound.phase, 'arrival');
  assert.equal(game.misses, 2);
});

test('go-around after reporting on tower frequency still requires manual assumption', () => {
  const game = start();
  game.tick(82);
  command(game, 'APP', 1, 'offer');
  game.tick(2);
  game.tick(1);
  const plane = game.planes[1];
  assert.equal(plane.phase, 'missed');
  assert.equal(plane.radio, 'TWR');
  assert.equal(plane.owner, 'APP');
  command(game, 'TWR', 1, 'assume');
  transfer(game, 1, 'APP');
});

test('pause freezes traffic, seat switching alone grants no authority', () => {
  const game = new Session();
  game.paused = true;
  game.tick(100);
  assert.equal(game.time, 0);
  assert.equal(game.issue('taxi'), false);
  game.paused = false;
  game.seat = 'TWR';
  assert.equal(game.issue('taxi'), false);
  game.tick(64);
  assert.equal(game.planes[1].phase, 'holding');
  assert.ok(game.planes[1].wait > 0);
  command(game, 'APP', 1, 'ils');
});
