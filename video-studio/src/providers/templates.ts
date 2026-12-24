import type { Provider } from "../types";

// Ready-made games, so "text to game" can be tried with no key and no GPU.
// The prompt only picks the game, speed and colour. It is not AI generation.
const COLOURS: Record<string, string> = { red: "#ff5a5f", green: "#3ddc97", blue: "#4ea8ff", yellow: "#ffd166", pink: "#ff7ad9", purple: "#b28dff", orange: "#ff9f43" };

export function pickGame(prompt: string) {
  const p = prompt.toLowerCase();
  const kind = /snake|worm/.test(p) ? "snake" : /pong|paddle|tennis|ping/.test(p) ? "pong" : "catch";
  const speed = /fast|hard/.test(p) ? 1.6 : /slow|easy/.test(p) ? 0.7 : 1;
  const colour = Object.entries(COLOURS).find(([name]) => p.includes(name))?.[1] ?? "#4ea8ff";
  return { kind, speed, colour };
}

const LOGIC: Record<string, string> = {
  catch: `let x,items,score,lives;function reset(){x=W/2;items=[];score=0;lives=3}
function step(){if(keys.ArrowLeft)x-=9;if(keys.ArrowRight)x+=9;if(touch!=null)x=touch;x=Math.max(50,Math.min(W-50,x));
if(Math.random()<.025*SPEED)items.push({x:20+Math.random()*(W-40),y:0});
for(const i of items){i.y+=4*SPEED;if(i.y>H-40&&Math.abs(i.x-x)<60){i.done=1;score++}else if(i.y>H){i.done=1;lives--}}
items=items.filter(i=>!i.done);box(x-50,H-30,100,14);for(const i of items)box(i.x-10,i.y-10,20,20);hud('Catch the blocks. Arrows or touch.  Lives '+lives);return lives>0}`,
  pong: `let y,cpu,b,score,lives;function serve(){b={x:W/2,y:H/2,dx:5*SPEED,dy:3*SPEED}}function reset(){y=H/2;cpu=H/2;score=0;lives=3;serve()}
function step(){if(keys.ArrowUp)y-=8;if(keys.ArrowDown)y+=8;if(touchY!=null)y=touchY;cpu+=Math.max(-4*SPEED,Math.min(4*SPEED,b.y-cpu));
b.x+=b.dx;b.y+=b.dy;if(b.y<8||b.y>H-8)b.dy*=-1;if(b.x<30&&b.dx<0&&Math.abs(b.y-y)<55){b.dx*=-1.05;score++}
if(b.x>W-30&&b.dx>0&&Math.abs(b.y-cpu)<55)b.dx*=-1;if(b.x<0){lives--;serve()}if(b.x>W){score+=5;serve()}
box(12,y-50,12,100);box(W-24,cpu-50,12,100);box(b.x-8,b.y-8,16,16);hud('Pong. Up/Down or touch.  Lives '+lives);return lives>0}`,
  snake: `const S=20;let s,d,f,score,t;function food(){f={x:Math.floor(Math.random()*Math.floor(W/S)),y:Math.floor(Math.random()*Math.floor(H/S))}}
function reset(){s=[{x:5,y:5}];d={x:1,y:0};score=0;t=0;food()}
function step(){const turn=(x,y)=>{if(x!==-d.x||y!==-d.y)d={x,y}};if(keys.ArrowUp)turn(0,-1);if(keys.ArrowDown)turn(0,1);if(keys.ArrowLeft)turn(-1,0);if(keys.ArrowRight)turn(1,0);
if(touch!=null){const dx=touch-s[0].x*S,dy=touchY-s[0].y*S;Math.abs(dx)>Math.abs(dy)?turn(Math.sign(dx),0):turn(0,Math.sign(dy))}
let alive=true;if((t+=SPEED)>=7){t=0;const h={x:s[0].x+d.x,y:s[0].y+d.y};
if(h.x<0||h.y<0||h.x>=Math.floor(W/S)||h.y>=Math.floor(H/S)||s.some(p=>p.x===h.x&&p.y===h.y))alive=false;else{s.unshift(h);if(h.x===f.x&&h.y===f.y){score++;food()}else s.pop()}}
for(const p of s)box(p.x*S+1,p.y*S+1,S-2,S-2);box(f.x*S+4,f.y*S+4,S-8,S-8);hud('Snake. Arrows or touch.');return alive}`,
};

export function gameHtml(prompt: string) {
  const { kind, speed, colour } = pickGame(prompt);
  return `<!doctype html><html><head><meta charset="utf-8"><style>body{margin:0;background:#0b0d12;overflow:hidden;touch-action:none}</style></head><body><canvas></canvas><script>
const c=document.querySelector('canvas'),g=c.getContext('2d'),W=c.width=innerWidth,H=c.height=innerHeight,SPEED=${speed},keys={};let touch=null,touchY=null,over=false;
addEventListener('keydown',e=>{keys[e.key]=1;e.preventDefault();if(over&&e.key===' ')restart()});addEventListener('keyup',e=>keys[e.key]=0);
const move=e=>{touch=e.clientX;touchY=e.clientY};addEventListener('pointerdown',e=>{move(e);if(over)restart()});addEventListener('pointermove',e=>e.buttons&&move(e));addEventListener('pointerup',()=>touch=touchY=null);
function box(x,y,w,h){g.fillStyle='${colour}';g.fillRect(x,y,w,h)}
function hud(t){g.fillStyle='#fff';g.font='15px sans-serif';g.fillText(t+'   Score '+score,12,22)}
${LOGIC[kind]}
function restart(){over=false;reset();loop()}
function loop(){g.clearRect(0,0,W,H);if(step())requestAnimationFrame(loop);else{over=true;g.fillStyle='#fff';g.font='22px sans-serif';g.fillText('Game over. Press Space or tap.',20,H/2)}}
reset();loop();
</script></body></html>`;
}

export const templates: Provider = {
  id: "templates",
  name: "Built-in mini games (free, no AI)",
  modes: ["text2game"],
  needsApiKey: false,
  description: "Snake, pong or catch. Say which one, plus “fast”, “slow” or a colour.",
  async generate(req) {
    const { kind } = pickGame(req.prompt);
    return { type: "game", url: gameHtml(req.prompt), note: `Ready-made ${kind} game, not AI generated.` };
  },
};
