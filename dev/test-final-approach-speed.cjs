const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../js/airport-session.js'),'utf8');
const site=fs.readFileSync(path.join(__dirname,'../js/airport-site.js'),'utf8');
const Session=vm.runInNewContext(site.slice(0,site.indexOf('const siteGroups'))+'\n'+source+';AirportSession');

function fixture(route){
 const game=new Session(),flight=game.planes[1];
 game.selected=1;game.seat='APP';flight.reported=true;flight.busy=0;
 flight.phase='holding';flight.holdFix='SPICA';flight.rwy=route.endsWith('24')?'24':'06';
 game.route(flight,'approach',game.actionLegs(flight,route));
 return {game,flight};
}

for(const route of ['ils','ils24','vis06','vis24']){
 test(route+' offers speed control before final and removes it on final',()=>{
  const {game,flight}=fixture(route);
  assert.ok(game.actions(flight).some(([key])=>key==='slow'));
  flight.path=flight.path.slice(-1);
  assert.equal(game.actions(flight).some(([key])=>key==='slow'),false);
  assert.equal(game.issue('slow'),false);
  flight.owner=game.seat='TWR';flight.land=true;
  assert.ok(game.actions(flight).some(([key])=>key==='missed'));
 });
}

test('earlier speed clearance preserves final-leg speed',()=>{
 const {game,flight}=fixture('ils'),initial=flight.path[0],final=flight.path.at(-1);
 const initialDuration=initial.duration,finalDuration=final.duration;
 assert.equal(game.issue('slow'),true);
 flight.pendingActs[0].fn();
 assert.ok(initial.duration>initialDuration);assert.equal(final.duration,finalDuration);
});

test('speed readback arriving on final does not slow the final descent',()=>{
 const {game,flight}=fixture('ils24');
 assert.equal(game.issue('slow'),true);
 flight.path=flight.path.slice(-1);const duration=flight.path[0].duration;
 flight.pendingActs[0].fn();assert.equal(flight.path[0].duration,duration);
});
