/* Roaming brain, main-process side. Works in GLOBAL virtual-desktop coords
   (DIP) so it can span every monitor. main.js ticks it and routes the pet to
   the overlay window of whichever display currently contains it. Logic only. */
'use strict';
const rnd=(a,b)=>a+Math.random()*(b-a);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const sign=(v)=>v<0?-1:1;
const geo=require('../shared/geometry');
const WEB=require('./web');
// "nothing changed for this long" = stuck, pick something new. A walk across a wide desktop or a parachute drop legitimately takes longer than
// a rest, so moving states get more time (7 s used to cut every walk over ~900 px short and re-decide in the middle of a long fall).
const STUCK_MS=7000, STUCK_MOVING_MS=30000, NO_PROGRESS_MS=900;   // NO_PROGRESS_MS: a walk that gets no closer for this long is over (never walk on the spot against an edge)

const Engine = {
  hooks:{}, size:140, baseSpeed:80, moveType:'walk', gait:'hop',
  pos:{x:300,y:200}, vel:{x:0,y:0}, facing:1,
  state:'idle', stateUntil:0, nextDecision:0, lastChange:0, target:null,
  onFloor:false, dragging:false, parachute:false, _chuteRolled:false, _wrapping:false, recent:[], cursor:{x:0,y:0},
  settings:{speed:1,personality:'chill',mischief:25},
  speakingUntil:0, _talkWalk:false,
  world:{x0:0,y0:0,x1:1280,y1:720,floors:[]}, displays:[], script:null, ledge:null, lastTick:0, _wantClimb:false, _peeking:false, _climbStopY:null,

  init(hooks, now){ this.hooks=hooks||{}; this.lastTick=now; this.lastChange=now; },

  // displays: electron screen.getAllDisplays() (bounds/workArea in DIP). Global coords.
  setWorld(displays){
    // a transient empty list (display sleep / RDP / dock changes) would make the world infinite and
    // park the pet nowhere: keep the last good layout instead.
    if(!displays||!displays.length) return;
    this.displays=displays.map(d=>({id:d.id,bounds:{x:d.bounds.x,y:d.bounds.y,width:d.bounds.width,height:d.bounds.height},workArea:{x:d.workArea.x,y:d.workArea.y,width:d.workArea.width,height:d.workArea.height}}));
    let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
    for(const d of displays){ const b=d.bounds; minX=Math.min(minX,b.x); minY=Math.min(minY,b.y); maxX=Math.max(maxX,b.x+b.width); maxY=Math.max(maxY,b.y+b.height); }
    this.world={ x0:minX,y0:minY,x1:maxX,y1:maxY,
      floors: displays.map(d=>({x0:d.workArea.x, x1:d.workArea.x+d.workArea.width, y:d.workArea.y+d.workArea.height})) };
    // real monitor rects, so floating pets pick targets ON a screen (not in gaps between monitors)
    this.screens = displays.map(d=>({x0:d.bounds.x, y0:d.bounds.y, x1:d.bounds.x+d.bounds.width, y1:d.bounds.y+d.bounds.height}));
    if(!isFinite(this.pos.x)) this.pos.x=(minX+maxX)/2;
    this.pos.x=clamp(this.pos.x,this.world.x0,this.world.x1-this.size);
    this.pos.y=clamp(this.pos.y,this.world.y0,this.world.y1-this.size);
  },
  setSize(px){ this.size=px; },
  setGait(g){ this.gait=g||'hop'; if(this.gait!=='web') this.web=this.line=this._homing=this._hang=this._webJob=this._webSpot=null; },   // 'hop' = slimes bounce; 'step' = cats walk smoothly
  // a random point on an ACTUAL monitor (upper area), for floating pets
  _floatPoint(){ const S=(this.screens&&this.screens.length)?this.screens[(Math.random()*this.screens.length)|0]
      :{x0:this.world.x0,y0:this.world.y0,x1:this.world.x1,y1:this.world.y1};
    return { x:rnd(S.x0+40,S.x1-40), y:rnd(S.y0+40, S.y0+(S.y1-S.y0)*0.62) }; },
  setMoveType(t){ if(t&&t!==this.moveType){ this.cancelScript('char'); this.web=this.line=this._homing=this._hang=this._webJob=this._webSpot=null; this.moveType=t; this.target=null; this._wantClimb=this._peeking=false; this._climbStopY=null; this._wrapping=false; this.onFloor=(t!=='float'); this.setState('idle',300); } },
  setSettings(s){ Object.assign(this.settings,s);
    if(s&&(s.stayPut||s.reduceMotion)) this.cancelScript('settings');
    if(s&&s.stayPut){ this.target=null; this._wantClimb=this._peeking=false; this._wrapping=false; }  // settle where it is
  },
  _pick(w){ const keys=Object.keys(w); let sum=keys.reduce((a,k)=>a+Math.max(0,w[k]),0), r=Math.random()*sum, ch='idle';
    for(const k of keys){ r-=Math.max(0,w[k]); if(r<=0){ch=k;break;} } return ch; },
  setCursor(p){ this.cursor=p; },
  // A speech line is on screen: the pet stops (walk / float drift / climb) until it is done, then carries on. Falls, throws, drags and scripts are not held.
  holdForSpeech(now,ms){ const d=Math.max(0,Math.min(6000,+ms||0)); this.speakingUntil=Math.max(this.speakingUntil,now+d); },
  isSpeaking(now){ return (now==null?this._now:now) < this.speakingUntil; },
  setLedge(seg){ this.ledge=seg||null; },
  onLedge(){ const L=this.ledge; if(!L||!this.onFloor) return false; const cx=this.pos.x+this.size/2; return cx>=L.x0&&cx<=L.x1&&Math.abs(this.pos.y-(L.y-this.size))<3; },
  floorAt(x){ const cx=x+this.size/2; let best=null;
    for(const f of this.world.floors) if(cx>=f.x0&&cx<=f.x1) best=best==null?f.y:Math.max(best,f.y);
    if(best==null){ // centre is in a gap between monitors: use the NEAREST monitor's floor, not the bottom of the whole desktop
      let bd=Infinity; for(const f of this.world.floors){ const dd=cx<f.x0?f.x0-cx:cx-f.x1; if(dd<bd){ bd=dd; best=f.y; } }
      if(best==null) best=this.world.y1; }
    let fy=best-this.size;
    // the active window's top edge is a ledge: land/perch on it only when at or above it
    const L=this.ledge; if(L&&cx>=L.x0&&cx<=L.x1){ const ly=L.y-this.size; if(ly<fy && this.pos.y<=ly+6) fy=ly; }
    return fy; },

  grab(){ this.cancelScript('drag'); this.dragging=true; this.target=null; this._wantClimb=this._peeking=false; this._climbStopY=null; this._wrapping=false;
    if(this.parachute){ this.parachute=false; this.hooks.event&&this.hooks.event('parachuteClose'); }  // don't leave a chute stuck when caught
    this._chuteRolled=false; this.setState('drag',1e9); this.hooks.event&&this.hooks.event('grab'); },
  dragTo(x,y){ const nx=clamp(x-this.size/2,this.world.x0-this.size*0.3,this.world.x1-this.size*0.7);
    const ny=clamp(y-this.size/2,this.world.y0-this.size*0.3,this.world.y1-this.size*0.3);
    this.vel.x=(nx-this.pos.x)*12; this.vel.y=(ny-this.pos.y)*12; this.pos.x=nx; this.pos.y=ny; },
  release(){ this.dragging=false;
    if(this.moveType==='float'){ this.target=null; this._wrapping=false; this.setState('idle',300); return; }   // ghosts just resume floating
    this.onFloor=false; this.vel.x=clamp(this.vel.x,-1400,1400); this.vel.y=clamp(this.vel.y,-1400,1400); this.setState('fall',1e9);
    if(Math.hypot(this.vel.x,this.vel.y)>950) this.hooks.event&&this.hooks.event('dizzy');
    this._maybeParachute(); this._chuteRolled=true; },   // one roll per throw (don't also roll the self-fall chance)
  _maybeParachute(){ if(this.gait==='step') return;   // cats land on their feet, no parachute
    const drop=this.floorAt(this.pos.x)-this.pos.y; if(!this.parachute && drop>150 && Math.random()<0.4){ this.parachute=true; if(this.vel.y>120)this.vel.y=120; this.hooks.event&&this.hooks.event('parachuteOpen'); } },
  petted(){ this.hooks.event&&this.hooks.event('pet'); },
  nap(){ this.setState('sleep',rnd(7000,15000)); this.hooks.event&&this.hooks.event('say',{kind:'sleep'}); },

  setState(s,dur){ if(this.state!==s) this.hooks.state&&this.hooks.state(s); this.state=s; this.stateUntil=this._now+(dur||0); this.lastChange=this._now; },

  decide(){ const now=this._now, per=this.settings.personality, mis=this.settings.mischief/100;
    if(this.settings.stayPut){                       // "naughty corner": stay put, in-place animations only
      const w={idle:3.2,sit:2.2,sleep:1.0,bounce:1.3,jump:0.6,look:1.4,say:1.0};
      if(this.settings.focus){ w.sleep=w.bounce=w.jump=w.say=0; }          // study focus: sit and idle quietly
      for(const k of this.recent) if(w[k]!=null) w[k]*=0.4;
      const ch=this._pick(w); this.recent.unshift(ch); this.recent=this.recent.slice(0,2); this.run(ch);
      this.nextDecision=now+rnd(1800,4200); return; }
    // the Mischief slider drives liveliness: more climbing / peeking / jumping / zoomies and less idling as it goes up
    const w={walk:3,idle:2.4-1.2*mis,sit:1.4-0.7*mis,sleep:0.8-0.5*mis,jump:1.0+1.6*mis,bounce:1.6+0.4*mis,climb:3.0*mis+.02,peek:2.2*mis+.02,say:1.0,look:1.6,zoom:2.5*mis+.1,
      toWindow:(this.ledge&&!this.onLedge())?2.4:0};
    if(per==='hyper'){w.walk+=2;w.jump+=2;w.sleep=.2;w.sit=.4;}
    if(per==='sleepy'){w.sleep+=2.5;w.sit+=2;w.walk-=1.2;}
    if(per==='naughty'){w.climb+=1.3;w.peek+=1;w.jump+=1;}
    if(per==='chill'){w.idle+=1;w.sit+=.6;}
    if(this.gait==='step'){ w.climb=0; w.peek=0; w.toWindow=0; w.bounce=0; }
    // Reduce motion: no climbing, peeking, jumping or bouncing, a short walk now and then, long rests
    if(this.settings.reduceMotion){ w.climb=w.peek=w.jump=w.bounce=w.toWindow=0; w.walk=0.5; w.idle+=2; w.sit+=2; }
    w.zoom=0;   // no random sprints: every buddy keeps a normal walking pace (user request, 0.9.0)  // cats don't wall-climb or slime-bounce
    for(const k of this.recent) if(w[k]!=null) w[k]*=0.35;
    const keys=Object.keys(w); let sum=keys.reduce((a,k)=>a+Math.max(0,w[k]),0), r=Math.random()*sum, ch='idle';
    for(const k of keys){ r-=Math.max(0,w[k]); if(r<=0){ch=k;break;} }
    this.recent.unshift(ch); this.recent=this.recent.slice(0,2); this.run(ch);
    this.nextDecision=now+rnd(1500,3800)/((per==='hyper'?1.8:per==='sleepy'?.7:1)*(1+0.5*mis))*(this.settings.reduceMotion?2.5:1); },
  run(b){ const mid=this.size/2,x0=this.world.x0,x1=this.world.x1; this._zoom=false;
    switch(b){
      case 'walk': { let a=x0+mid, b=x1-mid; if(this.onLedge()){ a=this.ledge.x0+mid*0.5; b=this.ledge.x1-mid*0.5; } // hop along the window edge when perched
        if(this.settings.reduceMotion){ const c=this.pos.x+mid, r=this.size*3; a=Math.max(a,c-r); b=Math.max(a,Math.min(b,c+r)); }   // a few steps, not the whole screen
        this.target=this._onFloorX(rnd(a,b))-mid; this.setState('walk',1e9); break; }   // a..b is where the sprite's CENTRE may go, the target is its left side
      case 'zoom': { const a=x0+mid, b2=x1-mid, cx=this.pos.x+mid, far=(cx-a)>(b2-cx)?[a,cx-(b2-a)*0.35]:[cx+(b2-a)*0.35,b2];   // a long dash to the far side
        this.target=this._onFloorX(clamp(rnd(Math.min(far[0],far[1]),Math.max(far[0],far[1])),a,b2))-mid; this._zoom=true; this.setState('walk',1e9); this.hooks.event&&this.hooks.event('wiggle'); break; }
      case 'idle': this.setState('idle',rnd(1200,3000)); break;
      case 'sit': this.setState('sit',rnd(2500,6000)); break;
      case 'sleep': this.nap(); break;
      case 'jump': if(this.onFloor){ this.vel.y=-rnd(380,560); this.onFloor=false; this.setState('fall',1e9); this.hooks.event&&this.hooks.event('jump'); } break;
      case 'bounce': if(this.onFloor){ this.vel.y=-rnd(150,240); this.vel.x=0; this.onFloor=false; this.setState('fall',1e9); this.hooks.event&&this.hooks.event('hop'); } break;
      case 'climb': this.climbWall(); break;
      case 'toWindow': { const L=this.ledge; if(!L){ this.setState('idle',600); break; }
        const nearLeft=Math.abs(this.pos.x-L.x0)<=Math.abs(this.pos.x-(L.x1-this.size));
        this.climbEdge=nearLeft?Math.max(this.world.x0,L.x0):Math.min(this.world.x1-this.size,L.x1-this.size);
        this._climbStopY=L.y-this.size; this.target=this.climbEdge; this.setState('walk',1e9); this._wantClimb=true; break; }
      case 'peek': this.peek(); break;
      case 'look': { const dir=(this.cursor&&isFinite(this.cursor.x))?sign(this.cursor.x-(this.pos.x+this.size/2)):0; this.hooks.event&&this.hooks.event('look',{dir}); this.setState('idle',rnd(900,1600)); break; }
      case 'say': this.hooks.event&&this.hooks.event('say',{kind:Math.random()<.4?'study':'idle'}); this.setState('idle',1600); break;
    } },
  // nearest x where the sprite's centre stands on a real monitor floor (never a target in the gap between monitors)
  _onFloorX(x){ const F=this.world.floors; if(this.onLedge()||!F||!F.length) return x; let best=x,bd=Infinity;
    for(const f of F){ const m=Math.min(this.size/2,(f.x1-f.x0)/2), c=clamp(x,f.x0+m,f.x1-m), d=Math.abs(c-x); if(d<bd){bd=d;best=c;} } return best; },
  climbWall(){ const toLeft=this.pos.x<(this.world.x0+this.world.x1)/2; this.climbEdge=toLeft?this.world.x0:this.world.x1-this.size;
    this.target=this.climbEdge; this.setState('walk',1e9); this._wantClimb=true; },
  peek(){ const toLeft=Math.random()<.5; this.target=toLeft?this.world.x0:this.world.x1-this.size;   // the edge itself: a spot beyond it can never be reached (it hopped against the edge for half a minute)
    this.setState('walk',1e9); this._peeking=true; },

  tick(now){ const dt=Math.min(0.05,(now-this.lastTick)/1000); this.lastTick=now; this._now=now;
    if(!this.dragging){ if(this.script){ this._cut=this.gait==='web'?this.webSnip(now):null; this._runScript(dt,now); } else this.step(dt,now); }
    if(!this.dragging&&!this.script&&this.gait!=='web'&&this.state!=='sleep'&&this.state!=='drag'&&this.state!=='climb'&&now-this.lastChange>((this.state==='walk'||this.state==='fall')?STUCK_MOVING_MS:STUCK_MS)&&!this.isSpeaking(now)){ this._wantClimb=this._peeking=false; this.target=null; this.decide(); }
    if(!this.dragging&&!this.script&&this.moveType!=='float'&&!this._wrapping) this._pullOntoScreens();
    // never let a non-finite position escape the tick (belt-and-braces; e.g. a
    // stray NaN from the floating/cursor-avoid math would crash the window move)
    if(!isFinite(this.pos.x)||!isFinite(this.pos.y)){
      const cx=(this.world.x0+this.world.x1)/2, cy=(this.world.y0+this.world.y1)/2;
      this.pos.x=isFinite(cx)?cx:300; this.pos.y=isFinite(cy)?cy:300;
      this.vel.x=0; this.vel.y=0; this._wrapping=false; this.target=null;
    }
  },
  step(dt,now){ if(this.moveType==='float'){ return this.stepFloat(dt,now); }
    const spd=this.baseSpeed*(this.settings.speed||1)*(this.settings.personality==='hyper'?1.5:this.settings.personality==='sleepy'?.6:1);
    const x0=this.world.x0,x1=this.world.x1;
    const climbing=this._wantClimb&&Math.abs(this.pos.x-(this.climbEdge==null?-1e9:this.climbEdge))<2;
    const talking=this.isSpeaking(now);
    if(!talking&&this._talkWalk){ this._talkWalk=false; if(this.target!=null&&this.state==='idle'&&this.onFloor) this.setState('walk',1e9); }   // line finished: pick the walk back up
    if(talking&&climbing) return;                                  // hang on the wall while the line shows
    if(talking&&this.state==='walk'&&this.onFloor){ this._talkWalk=true; this.setState('idle',0); }   // stop and talk (the target is kept)
    if(climbing){ if(this.state!=='climb') this.setState('climb',1e9); this.pos.y-=spd*1.3*dt; this.facing=this.climbEdge===x0?1:-1;
      if(this._climbStopY!=null && this.pos.y<=this._climbStopY){ // reached the window top -> perch
        this.pos.y=this._climbStopY; this._wantClimb=false; this._climbStopY=null; this.onFloor=true; this.vel.y=0; this.setState('idle',rnd(800,1800)); return; }
      if(this.pos.y<this.world.y0+rnd(10,60)){ this._wantClimb=false; this._climbStopY=null; this.onFloor=false; this.vel.y=0; this.setState('fall',1e9); } return; }
    if(this.state==='walk'){
      if(this.target==null){ if(this.onFloor&&!this._wantClimb) this.setState('idle',400); }          // nowhere to go (pulled back onto a monitor, settled): stand, do not walk on the spot
      else { this.target=clamp(this.target,x0,x1-this.size); const left=Math.abs(this.target-this.pos.x);
        if(this._wayFor!==this.target||left<this._wayLeft-2){ this._wayFor=this.target; this._wayLeft=left; this._wayAt=now; }
        else if(this.onFloor&&left>=this.size*0.35&&now-this._wayAt>NO_PROGRESS_MS){ this._wayFor=null; this.target=null; this._wantClimb=this._peeking=this._zoom=false; this._climbStopY=null; this.setState('idle',rnd(500,1200)); } }
    } else this._wayFor=null;
    if(this.state==='walk'&&this.target!=null&&this.onFloor){ const d=this.target-this.pos.x, hp=(this.settings.speed||1);
      if(Math.abs(d)<this.size*0.35){ this.pos.x=this.target; this.target=null; this._zoom=false;
        if(this._peeking){ this._peeking=false; this.hooks.event&&this.hooks.event('look'); this.setState('idle',rnd(900,1800)); }
        else if(!this._wantClimb) this.setState('idle',rnd(400,1200)); }
      else if(this.gait==='step'){ // cats walk smoothly along the floor instead of hopping
        this.facing=sign(d); this.pos.x+=this.facing*spd*1.6*(this._zoom?2.6:1)*dt; }
      else if(now>=(this._nextHop||0)){ // slimes hop, they don't walk
        this.facing=sign(d); this.vel.y=-rnd(230,320)*(0.9+0.3*hp); this.vel.x=this.facing*rnd(120,185)*(0.7+0.5*hp);
        this.onFloor=false; this.hooks.event&&this.hooks.event('hop'); } }
    const fy=this.floorAt(this.pos.x);
    if(this.pos.y<fy||this.vel.y<0){
      // chance to pop a parachute on a big fall the pet caused itself (not just throws)
      if(this.gait!=='step' && !this.parachute && !this._chuteRolled && this.vel.y>60 && (fy-this.pos.y)>220){ this._chuteRolled=true;
        if(Math.random()<0.35){ this.parachute=true; if(this.vel.y>120)this.vel.y=120; this.hooks.event&&this.hooks.event('parachuteOpen'); } }
      const g=this.parachute?520:2300; this.vel.y+=g*dt;
      if(this.parachute){ if(this.vel.y>150)this.vel.y=150; this.pos.x+=Math.sin(now/480)*22*dt; }
      this.pos.y+=this.vel.y*dt; this.onFloor=false; this.pos.x+=this.vel.x*dt;
      // ceiling: a hard upward flick (esp. with the parachute's weak gravity) used to carry the pet hundreds of px above the screen for seconds
      if(this.pos.y<this.world.y0){ this.pos.y=this.world.y0; if(this.vel.y<0) this.vel.y=0; } this.vel.x*=(1-dt*(this.parachute?2.4:1.6));
      if(this.parachute && (fy-this.pos.y)<46){ this.parachute=false; this.hooks.event&&this.hooks.event('parachuteClose'); } }
    if(this.pos.y>=fy){
      if(!this.onFloor){ if(this.parachute){ this.parachute=false; this.hooks.event&&this.hooks.event('parachuteClose'); }
        if(this.vel.y>120) this.hooks.event&&this.hooks.event('land',{vy:this.vel.y}); this._nextHop=now+rnd(90,240); if(this.state==='fall') this.setState('idle',400); }
      // a climb that was cut short (focus started, pulled back onto a monitor, resized) ends here: it used to stand on the floor in the climbing pose for good
      if(this.state==='climb'){ this._wantClimb=false; this._climbStopY=null; this.target=null; this.setState('idle',400); }
      this.pos.y=fy; this.vel.y=0; this.onFloor=true; this._chuteRolled=false; }
    this.pos.x=clamp(this.pos.x,x0,x1-this.size);
    if(now>this.nextDecision&&!talking&&this.onFloor&&!this._wantClimb&&['idle','sit','walk'].includes(this.state)&&(this.state!=='walk'||this.target==null)) this.decide();
    if(this.state==='sleep'&&now>this.stateUntil) this.setState('idle',300); },
  // --- floating creatures (ghost): drift freely, no gravity/hops/climb ---
  // ---- Bobbin the spider (gait 'web', a floater as far as the rest of the app cares): lives in a top corner, spins a web across it, and hangs from a thread everywhere else ----
  // the web of the nearest top corner; a finished one stays finished when only the size or the screen changed
  ensureWeb(){ const D=this.currentDisplay(), mid=this.pos.x+this.size/2, near=mid-D.x0<=D.x1-mid?1:-1, w=this.web, keep=w&&['x0','x1','y0','y1'].every(k=>w.D[k]===D[k]);
    const side=keep&&(!this._homing||Math.abs(mid-(D.x0+D.x1)/2)<this.size)?w.side:near;
    if(!WEB.same(w,D,side,this.size)){ const full=w&&w.side===side&&WEB.done(w); this.web=WEB.make(D,side,this.size); if(full) for(const t of this.web.threads) t.k=1; this._webJob=null; }
    return this.web; },
  webAt(q){ const w=this.web, p=WEB.toWorld(w,q), S=this.size; return { x:clamp(p.x-S/2,w.D.x0,w.D.x1-S), y:clamp(p.y-S/2,w.D.y0,w.D.y1-S) }; },   // sprite position for a point on the web
  _goTo(p,v,dt){ const dx=p.x-this.pos.x, dy=p.y-this.pos.y, d=Math.hypot(dx,dy), m=v*dt; if(Math.abs(dx)>2) this.facing=sign(dx);
    if(d<=m||d<0.5){ this.pos.x=p.x; this.pos.y=p.y; return true; } this.pos.x+=dx/d*m; this.pos.y+=dy/d*m; return false; },
  // the cursor is a pair of scissors: snips what it crosses, the web and the thread the spider hangs from. -> { web: n, line: bool }
  webSnip(now){ const c=this.cursor, p=this._snipFrom, r={web:0,line:false}; this._snipFrom=c&&isFinite(c.x)?{x:c.x,y:c.y}:null;
    if(!p||!this._snipFrom||this.dragging||Math.hypot(c.x-p.x,c.y-p.y)>4000) return r;
    if(this.web) r.web=WEB.snip(this.web,WEB.toLocal(this.web,p),WEB.toLocal(this.web,c),now);
    const L=this.line; if(L&&!L.cut&&(p.x-L.x)*(c.x-L.x)<=0&&p.x!==c.x){ const y=p.y+(c.y-p.y)*(L.x-p.x)/(c.x-p.x); if(y>L.y0&&y<this.pos.y-2){ L.cut=y; r.line=true; } }
    return r; },
  stepWeb(dt,now){ if(this.state==='drag'){ this.line=null; this._homing=true; this._hang=null; this._webJob=null; this._snipFrom=null; return; }
    const say=(type,d)=>this.hooks.event&&this.hooks.event(type,d), S=this.size, w=this.ensureWeb(), quiet=this.settings.stayPut||this.settings.focus, cut=this.webSnip(now), v=S*2*Math.min(1.6,Math.max(0.6,this.settings.speed||1));
    if(this._homing==null) this._homing=!WEB.inside(w,{x:this.pos.x+S/2,y:this.pos.y+S/2});
    if(!this._homing&&!WEB.inside(w,{x:this.pos.x+S/2,y:this.pos.y+S/2})) this._homing=true;
    // ---- off the web: drops a little, the thread catches, climbs it to the top edge and walks along the edge to its corner
    if(this._homing){ const h=this._hang||(this._hang={ph:'drop',t:0,v:0,fell:0}); h.t+=dt;
      if(h.ph==='drop'){ h.v+=1500*dt; const y=Math.min(this.pos.y+h.v*dt,w.D.y1-S); h.fell+=y-this.pos.y; this.pos.y=y; if(this.state!=='fall') this.setState('fall',1e9);
        if(h.t>0.28||y>=w.D.y1-S){ h.ph='catch'; h.t=0; h.y=this.pos.y; this.line={x:this.pos.x+S/2,y0:w.D.y0}; this.setState('hang1',1e9); say('squash',{a:0.25}); } }
      else if(h.ph==='catch'){ this.pos.y=clamp(h.y+Math.sin(h.t*9)*Math.exp(-h.t*4)*S*0.22,w.D.y0,w.D.y1-S); if(h.t>0.9&&(!this.settings.stayPut||this.settings.focus)&&!this.isSpeaking(now)) h.ph='climb'; }
      else if(h.ph==='climb'){ if(this.isSpeaking(now)) return; const p=(now/170|0)%2?'hang2':'hang1'; if(this.state!==p) this.setState(p,1e9); if(this._goTo({x:this.pos.x,y:w.D.y0},v*1.3,dt)){ h.ph='edge'; this.line=null; this.setState('walk',1e9); } }
      else { if(this.isSpeaking(now)) return; if(this._goTo({x:this.webAt([w.R*0.7,0]).x,y:w.D.y0},v*1.2,dt)){ this._homing=false; this._hang=null; this.setState('idle',0); this.nextDecision=now+1500; } }
      if(cut.line){ h.ph='drop'; h.t=0; h.v=0; this.line=null; say('popup',{text:'Snip?!'}); }
      return; }
    this.line=null;
    if(cut.web&&!quiet&&this.state!=='sleep'&&now-(this._snipSaid||-1e9)>5000){ this._snipSaid=now; this._webJob=null; this.setState('surprised',1100); say('squash',{a:0.2}); say('popup',{text:w.snips>25?'My poor web!':w.snips>8?'Again?!':'Hey! My web!'}); this.nextDecision=now+3000; return; }
    if(this.state==='surprised'){ if(now<this.stateUntil) return; this.setState('idle',0); }
    if(this.state==='sleep'){ if(now>this.stateUntil) this.setState('idle',200); return; }
    if(this.isSpeaking(now)) return;
    if(quiet){ if(this.state!=='idle') this.setState('idle',0); if(this._goTo(this.webAt(w.home),this.settings.stayPut&&!this.settings.focus?0:v*0.6,dt)) this._webJob=null; return; }
    // ---- spinning: to the start of the next thread, then along it with the silk running out behind
    const j=this._webJob;
    if(j){ const t=j.t; if(!j.on){ if(this._goTo(this.webAt(t.a),v*1.25,dt)) j.on=true; }
      else if(j.on&&t.k<1){ t.k=Math.min(1,t.k+v*dt/Math.max(20,WEB.lengthOf(t))); const q=this.webAt(WEB.point(t,t.k)); if(Math.abs(q.x-this.pos.x)>0.3) this.facing=sign(q.x-this.pos.x); this.pos.x=q.x; this.pos.y=q.y; w.fx.push({t:'k',id:t.id,k:t.k}); }
      if(t.k>=1){ this._webJob=null; if(WEB.done(w)){ this._homeWalk=true; say('popup',{text:w.snips?'All mended!':'Ta-da!'}); w.fx.push({t:'shine'}); } }
      return; }
    const c=this.cursor, busy=c&&isFinite(c.x)&&now-w.snipAt<20000&&WEB.inside(w,c), t=busy?null:WEB.next(w,now);   // the scissors are still there: no point in mending yet
    if(t){ this._webJob={t,on:false}; this.setState('walk',1e9); return; }
    if(!this._goTo(this.webAt(this._webSpot||w.home),v,dt)){ if(this.state!=='walk') this.setState('walk',1e9); return; }
    if(this.state==='walk'){ this.setState('idle',0); this.nextDecision=now+rnd(2500,6000); }
    if(now>this.nextDecision){ const r=Math.random(); this._webSpot=null;
      if(r<0.08) this.nap(); else if(r<0.18) say('say',{kind:'idle'});
      else if(r<0.5&&!this.settings.reduceMotion){ const q=WEB.point(w.threads[(Math.random()*w.threads.length)|0],0.5); this._webSpot=q[1]>=w.home[1]*0.95?q:null; }   // a stroll over the web (not so high that a speech line would leave the screen)
      if(this.state!=='sleep') this.setState('idle',0); this.nextDecision=now+rnd(4000,9000); } },
  stepFloat(dt,now){ if(this.gait==='web') return this.stepWeb(dt,now); const W0=this.world.x0,W1=this.world.x1,H0=this.world.y0,H1=this.world.y1;
    if(this.state==='drag'){ return; }
    if(this.isSpeaking(now)&&!this._wrapping) return;                // hover still while a line shows (a wall-dash in flight is not interrupted)
    if(this.state!=='sleep'){
      if(!this.target||typeof this.target!=='object') this.target = (this.settings.stayPut||this.settings.reduceMotion)   // arrived: wait there until the next decision
        ? {x:this.pos.x+this.size/2, y:this.pos.y+this.size/2} : this._floatPoint();
      const slow=this._wrapping?1.05:0.6;                              // ghost drifts gently (was too fast)
      const tx=this.target.x-this.size/2, ty=this.target.y-this.size/2, e=Math.min(1,dt*slow*(this.settings.speed||1));
      this.pos.x+=(tx-this.pos.x)*e; this.pos.y+=(ty-this.pos.y)*e;
      // shy away from the cursor, but NOT when told to stay put
      if(!this.settings.stayPut && this.cursor&&isFinite(this.cursor.x)){ const cx=this.pos.x+this.size/2, cy=this.pos.y+this.size/2;
        const dx=cx-this.cursor.x, dy=cy-this.cursor.y, d=Math.hypot(dx,dy), R=175+this.size*0.6;
        if(d<R && d>0.1){ const push=(1-d/R)*300*dt; this.pos.x+=dx/d*push; this.pos.y+=dy/d*push;
          if(!this._wrapping) this.target={x:clamp(cx+dx/d*320,W0+20,W1-20),y:clamp(cy+dy/d*220,H0+20,H0+(H1-H0)*0.78)}; } }
      this.facing=sign((tx-this.pos.x)||this.facing);
      if(!this._wrapping && Math.abs(tx-this.pos.x)<6&&Math.abs(ty-this.pos.y)<6) this.target=null;
    } else if(now>this.stateUntil) this.setState('idle',200);
    if(this._wrapping){                                                 // dash off one edge, reappear on the other
      if(this.pos.x>W1+4){ this.pos.x=W0-this.size; this._wrapping=false; this.target={x:rnd(W0+60,W0+(W1-W0)*0.4),y:this.pos.y+this.size/2}; }
      else if(this.pos.x+this.size<W0-4){ this.pos.x=W1; this._wrapping=false; this.target={x:rnd(W0+(W1-W0)*0.6,W1-60),y:this.pos.y+this.size/2}; }
      this.pos.y=clamp(this.pos.y,H0,H1-this.size);
    } else { this.pos.x=clamp(this.pos.x,W0,W1-this.size); this.pos.y=clamp(this.pos.y,H0,H1-this.size); }
    if(now>this.nextDecision&&this.state!=='sleep') this.decideFloat(now);   // a nap is a nap: it used to be cut off by the next decision (and announced again)
  },
  decideFloat(now){ const r=Math.random(), W0=this.world.x0,W1=this.world.x1,H0=this.world.y0,H1=this.world.y1;
    if(this.settings.stayPut){                       // hover in place, no roaming/wrap
      this._wrapping=false; this.target={x:this.pos.x+this.size/2, y:this.pos.y+this.size/2};
      if(!this.settings.focus){ if(r<0.30) this.hooks.event&&this.hooks.event('phase'); else if(r<0.45) this.nap(); else if(r<0.6) this.hooks.event&&this.hooks.event('say',{kind:'idle'}); }
      this.setState('idle',0); this.nextDecision=now+rnd(2600,4800); return; }
    if(this.settings.reduceMotion){                  // hover where it is, drift a little now and then; no fading, no wall dash
      this._wrapping=false; const cx=this.pos.x+this.size/2, cy=this.pos.y+this.size/2, k=r<0.25?this.size*2:0;
      this.target={ x:clamp(cx+rnd(-k,k),W0+20,W1-20), y:clamp(cy+rnd(-k,k)*0.4,H0+20,H0+(H1-H0)*0.78) };
      if(r>0.93) this.nap(); else { if(r>0.86) this.hooks.event&&this.hooks.event('say',{kind:'idle'}); this.setState('idle',0); }
      this.nextDecision=now+rnd(6000,11000); return; }
    if(r<0.07) this.nap();
    else if(r<0.23){ this.hooks.event&&this.hooks.event('phase'); this.setState('idle',0); }      // phase out/in
    else if(r<0.37){ const goRight=this.pos.x<(W0+W1)/2; this._wrapping=true;                       // vanish through a wall, emerge opposite
      this.target={x:goRight?W1+this.size*1.6:W0-this.size*1.6, y:clamp(this.pos.y+this.size/2,H0+30,H0+(H1-H0)*0.7)}; this.setState('idle',0); }
    else { this._wrapping=false; this.target=this._floatPoint(); if(Math.random()<.08)this.hooks.event&&this.hooks.event('say',{kind:'idle'}); this.setState('idle',0); }
    this.nextDecision=now+rnd(2600,4800);
  },
  // --- safety: keep the pet reachable ---------------------------------------
  // Centre of the sprite in a dead zone (outside every monitor: gaps/offsets between monitors of different
  // sizes, a monitor that was unplugged) -> pull it back onto the nearest monitor.
  _pullOntoScreens(){ if(!this.displays.length) return;
    if(geo.displayAt(this.displays,this.pos.x+this.size/2,this.pos.y+this.size/2)) return;
    const c=geo.clampSpriteToDisplays(this.pos,this.size,this.displays);
    if(c.moved){ this.pos.x=c.x; this.pos.y=c.y; this.vel.x=0; this.vel.y=0; this.onFloor=false; this._wantClimb=this._peeking=false; this.target=null; } },
  // Watchdog / "Bring buddy back": cancel everything, clear every interaction flag, put the pet
  // back on a real monitor (at `at` if given) and let it settle to the floor.
  rescue(at){ this.cancelScript('rescue');
    if(this.parachute){ this.parachute=false; this.hooks.event&&this.hooks.event('parachuteClose'); }
    this.dragging=false; this.vel.x=0; this.vel.y=0; this.target=null; this._wantClimb=this._peeking=false; this._climbStopY=null; this._wrapping=false;
    this._chuteRolled=false; this.onFloor=false;
    if(at&&geo.finite(at.x)&&geo.finite(at.y)){ this.pos.x=at.x; this.pos.y=at.y; }
    else { const c=geo.clampSpriteToDisplays(this.pos,this.size,this.displays); this.pos.x=c.x; this.pos.y=c.y; }
    if(!geo.finite(this.pos.x)||!geo.finite(this.pos.y)){ const h=geo.homePosition(this.size,this.displays); this.pos.x=h.x; this.pos.y=h.y; }
    this.setState('idle',600); },
  // Drop a drag that the renderer never finished (lost pointerup, renderer crash/reload, window hidden mid-drag).
  forceRelease(){ if(!this.dragging) return false; this.release(); return true; },

  // --- scripted antics (cat chase, hero stunts) -------------------------------
  // A script is { name, maxMs, update(engine,dt,now) -> true when finished, cancel?(engine,reason) }.
  // While one runs the normal brain is suspended. Dragging, rescue, a character swap, stay-put or
  // the window hiding cancel it, and a time cap guarantees it can never get stuck.
  // A resting-walk is not "busy": stop it where it is so a due antic/prank can start (never touches scripts, drags, sleep, jumps, climbs).
  settle(){ if(this.script||this.dragging||this.moveType==='float'||this.parachute) return false;
    if(this.onLedge()){ this.ledge=null; this.target=null; this.onFloor=false; this.vel.x=0; this.vel.y=0; this._wantClimb=this._peeking=this._zoom=false; this._climbStopY=null;   // perched on a window: step down to the ground
      this.setState('fall',1e9); this.nextDecision=Math.max(this.nextDecision||0,(this._now||0)+3500); return true; }
    const st=this.state; if(st!=='walk'&&st!=='climb'&&st!=='fall') return false;
    this._wantClimb=this._peeking=this._zoom=false; this._climbStopY=null;
    if(st==='walk'){ this.target=null; this.vel.x=0; this.setState('idle',900); }          // stop where it is (a hop in flight just lands)
    else if(st==='climb'){ this.target=null; this.onFloor=false; this.vel.y=0; this.setState('fall',1e9); }   // let go of the wall
    this.nextDecision=Math.max(this.nextDecision||0,(this._now||0)+2500);                    // hold the random brain while the caller waits for the landing
    return true; },
  canStartScript(air){ return !(this.gait==='web'&&(this._homing||this._webJob)) && !this.script && !this.dragging && (this.onFloor || (air === true && this.moveType === 'float')) && !this.settings.stayPut && !this.parachute
    && (this.state==='idle'||this.state==='sit') && !this.isSpeaking() && !this.onLedge() && this.displays.length>0; },
  currentDisplay(){ const d=geo.displayForSprite(this.pos,this.size,this.displays)||this.displays[0]; return d?{x0:d.workArea.x,x1:d.workArea.x+d.workArea.width,y0:d.workArea.y,y1:d.workArea.y+d.workArea.height}:{x0:this.world.x0,x1:this.world.x1,y0:this.world.y0,y1:this.world.y1}; },
  startScript(s,now){ if(!this.canStartScript(s.allowAir === true)) return false;
    this.script=s; this._scriptAt=now==null?this._now:now; this.target=null; this._wantClimb=this._peeking=false; this.vel.x=0; this.vel.y=0;
    try{ s.init&&s.init(this,this._scriptAt); }catch(err){ this.script=null; return false; }
    return true; },
  cancelScript(reason){ const s=this.script; if(!s) return false; this.script=null;
    try{ s.cancel&&s.cancel(this,reason||'cancel'); }catch(err){}
    this._scriptCleanup(); return true; },
  _runScript(dt,now){ const s=this.script; let done=false;
    try{ done=!!s.update(this,dt,now); if(now-this._scriptAt>(s.maxMs||20000)+1500) done=true; }catch(err){ done=true; }
    if(done&&this.script===s){ this.script=null; try{ s.cancel&&s.cancel(this,'done'); }catch(err){} this._scriptCleanup(); } },
  _scriptCleanup(){ this.hooks.toy&&this.hooks.toy({type:'end'});
    this.prop=null; this._snipFrom=null;   // the owl's branch goes back into the edge
    this.target=null; this.vel.x=0; this.vel.y=0; this.onFloor=false; this.lastChange=this._now||0;
    const c=geo.clampSpriteToDisplays(this.pos,this.size,this.displays); if(this.displays.length){ this.pos.x=c.x; this.pos.y=c.y; }
    if(this.state!=='sleep') this.setState('idle',700); },
  hitTest(x,y,pad){ pad=(pad==null)?14:pad; return x>=this.pos.x-pad&&x<=this.pos.x+this.size+pad&&y>=this.pos.y-pad&&y<=this.pos.y+this.size+pad; },
};
module.exports = Engine;

// An isolated engine for one extra buddy (multi-pet mode): same behaviour, its own state. The exported singleton above is unchanged.
Engine.create = function create() {
  const e = Object.create(Engine);
  Object.assign(e, {
    hooks: {}, size: 140, baseSpeed: 80, moveType: 'walk', gait: 'hop',
    pos: { x: 300, y: 200 }, vel: { x: 0, y: 0 }, facing: 1,
    state: 'idle', stateUntil: 0, nextDecision: 0, lastChange: 0, target: null,
    onFloor: false, dragging: false, parachute: false, _chuteRolled: false, _wrapping: false, recent: [], cursor: { x: 0, y: 0 },
    settings: { speed: 1, personality: 'chill', mischief: 25 },
    speakingUntil: 0, _talkWalk: false,
    world: { x0: 0, y0: 0, x1: 1280, y1: 720, floors: [] }, displays: [], screens: undefined, script: null, ledge: null, lastTick: 0, _wantClimb: false, _peeking: false, _climbStopY: null,
    _now: 0, _nextHop: 0, _zoom: false, climbEdge: undefined, mischief: null,
    web: null, line: null, prop: null, _homing: null, _hang: null, _webJob: null, _webSpot: null, _snipFrom: null, _snipSaid: null, _cut: null,
  });
  return e;
};
