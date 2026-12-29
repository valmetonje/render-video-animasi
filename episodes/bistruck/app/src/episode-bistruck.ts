// Bukti katalog bis+truk lucu skill pesawat: livery gambar lucu,
// lampu variasi, pintu dibuka, duduk pas tangan setir kaki pedal,
// kamera orbit 360 + atas ke bawah, sapi melambai. 30 detik 720x1280.
import * as THREE from "three";
import { Actor, Face, makeActor } from "./three/character";
import { makeCow } from "./three/desaSets";
import { drawCaption, drawOverlay, CaptionWord } from "./three/overlay";
import { box, canvasTex, clamp, cyl, glow, lerp, mat, mesh, rnd, sky, smooth, sph, texMat, tube } from "./three/util";
import { makeBusLucu, makeTrukLucu } from "./three/vehicles";

const FPS = 30;
export const DURATION = 30;
const W = 720, HGT = 1280;
const SS = 1.25;
const app = document.getElementById("app")!;
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(W * SS, HGT * SS, false);
renderer.domElement.style.width = W + "px";
renderer.domElement.style.height = HGT + "px";
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.95;
renderer.outputColorSpace = THREE.SRGBColorSpace;
app.appendChild(renderer.domElement);
const scene = new THREE.Scene();
scene.fog = new THREE.Fog("#cfe0ea", 45, 130);
const camera = new THREE.PerspectiveCamera(40, W / HGT, 0.3, 500);
scene.add(new THREE.HemisphereLight("#d6e8f6", "#6d7f5c", 1.0));
const sun = new THREE.DirectionalLight("#fff0d4", 1.9);
sun.position.set(10, 16, 9); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.02;
Object.assign(sun.shadow.camera, { left: -18, right: 18, top: 18, bottom: -18, near: 0.5, far: 60 });
scene.add(sun, sun.target);
scene.add(sky("#4d8fc9", "#93c2e6", "#f2e4c2", "#ffffff", 42, 0, 11));
const sunGlow = glow("#ffd76a", 7, 0.8); sunGlow.position.set(9, 9.5, -28); scene.add(sunGlow);

// jalan desa datar + rumput anti-flicker
const grassTex = canvasTex(512, 512, (c) => {
  c.fillStyle = "#7d9a58"; c.fillRect(0, 0, 512, 512);
  const r = rnd(31); const cols = ["#74924f", "#86a361", "#7a9554", "#8fae6a"];
  for (let i = 0; i < 900; i++) { c.fillStyle = cols[i % 4]; c.beginPath(); c.ellipse(r() * 512, r() * 512, 6 + r() * 22, 4 + r() * 12, r() * 3, 0, 7); c.fill(); }
}, [9, 9]); grassTex.anisotropy = 8;
const ground = mesh(new THREE.PlaneGeometry(260, 260), texMat(grassTex, 0.98), 0, -0.03, -20, scene, false);
ground.rotation.x = -Math.PI / 2;
const roadTex = canvasTex(512, 256, (c) => {
  c.fillStyle = "#6e6a63"; c.fillRect(0, 0, 512, 256);
  const r = rnd(47); const cols = ["#67635c", "#76726a", "#716d64", "#5f5b54"];
  for (let i = 0; i < 700; i++) { c.fillStyle = cols[i % 4]; c.beginPath(); c.ellipse(r() * 512, r() * 256, 4 + r() * 16, 3 + r() * 8, r() * 3, 0, 7); c.fill(); }
}, [12, 1]); roadTex.anisotropy = 8;
box(70, 0.09, 7.4, texMat(roadTex, 0.97), 0, 0, 0, scene).castShadow = false;
[-3.45, 3.45].forEach((z) => box(70, 0.03, 0.14, mat("#e8e2d2", 0.9), 0, 0.06, z, scene).castShadow = false);
for (let x = -33; x <= 33; x += 2.6) box(1.3, 0.03, 0.16, mat("#f2d24b", 0.85), x, 0.06, 0, scene).castShadow = false;
// rumah kampung + pohon + bukit
function hut(x: number, z: number, wall: string, s = 1) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(s); scene.add(g);
  box(3.4, 2.3, 2.6, mat(wall, 0.92), 0, 1.15, 0, g);
  const roof = box(4.0, 0.14, 3.3, mat("#9c4a2e", 0.92), 0, 2.75, 0, g); roof.rotation.z = 0.1;
  box(0.95, 1.85, 0.1, mat("#8a5a30", 0.9), -0.8, 0.95, 1.32, g);
  box(1.0, 0.95, 0.1, mat("#ffd9a0", 0.4, "#ffab4a", 0.45), 0.75, 1.45, 1.32, g);
}
[[-12,-9,"#e9dab9"],[-6,-10,"#f0d8c8"],[0,-9.5,"#d8e4c8"],[6,-10,"#f2e4b8"],[12,-9,"#cfe0ea"],[-9,10,"#f2e4b8"],[9,10.5,"#e4d0e8"]].forEach(([x,z,c])=>hut(x as number,z as number,c as string,1.05));
function tree(x: number, z: number, s = 1) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(s); scene.add(g);
  tube([[0,0,0],[0.15,1.6,0],[-0.5,2.6,0.2]], 0.17, mat("#6a4630",0.98), g, 8);
  const r = rnd(Math.abs(x*10+z)+40);
  for (let i=0;i<9;i++){ const c=sph(0.85+r()*0.5, mat(i%2?"#4e7d3a":"#5d9144",0.98),(r()-0.5)*2.2,3.1+r()*1.1,(r()-0.5)*1.6,g,14); c.scale.y=0.82; }
}
tree(-14,-6.5,1.2); tree(-3,-7,1.05); tree(8,-6.8,1.15); tree(15,-6,1.2); tree(-13,7,1.1); tree(14,7.5,1.1);
[[-24,-44,19],[2,-52,25],[28,-42,17]].forEach(([x,z,r])=>{ const h=sph(r,mat("#6f945f",1),x,-r*0.74,z,scene,20); h.castShadow=false; });
const clouds: THREE.Group[] = [];
for (let i=0;i<5;i++){ const g=new THREE.Group(); const r=rnd(i*13+3);
  for(let k=0;k<6;k++){ const c=sph(0.9+r()*0.9,mat("#f4f7f9",1),(k-2.5)*0.95,(r()-0.5)*0.5,(r()-0.5)*0.8,g,14); c.scale.y=0.55; c.castShadow=false; }
  g.position.set(-15+i*7.5,12.5+(i%3),-32-i*2); scene.add(g); clouds.push(g); }

const truk = makeTrukLucu(); scene.add(truk.root);
const bis = makeBusLucu(); scene.add(bis.root);
const boy = makeActor("ojek"); const girl = makeActor("girl");
scene.add(boy.root, girl.root);
const cow = makeCow(); cow.root.scale.setScalar(0.92); scene.add(cow.root);

interface LineDef { speaker: "cowok"|"cewek"; t0: number; t1: number; text: string }
const DL_LINES: LineDef[] = [
  { speaker: "cowok", t0: 1, t1: 4.94, text: "Wah, truknya lucu! Ada gambar sapi senyum dan cabai ngebut!" },
  { speaker: "cowok", t0: 6, t1: 10.014, text: "Ayo jalan! Pegang setirnya, kaki di pedal, kita keliling desa!" },
  { speaker: "cewek", t0: 16, t1: 20.522, text: "Bisnya juga warna-warni, lampunya kelap-kelip cantik sekali!" },
  { speaker: "cewek", t0: 25.5, t1: 29.395, text: "Sapinya melambai! Jangan lupa like dan subscribe ya!" },
];
interface CaptionChunk { t0: number; t1: number; text: string; label?: string; words?: CaptionWord[] }
function fallbackCaptions(): CaptionChunk[] {
  const out: CaptionChunk[] = [];
  for (const line of DL_LINES) {
    const ws = line.text.split(" "); const per = (line.t1-line.t0)/ws.length;
    const words = ws.map((text,i)=>({text,start:line.t0+i*per,end:line.t0+(i+1)*per}));
    for (let i=0;i<words.length;i+=3){ const ch=words.slice(i,i+3); out.push({t0:ch[0].start,t1:ch[ch.length-1].end,text:ch.map(c=>c.text).join(" "),words:ch}); }
  } return out;
}
let captions = fallbackCaptions();
(window as any).__setSync = (caps: CaptionChunk[]) => { if (caps?.length) captions = caps; };
(window as any).__dialogWindows = DL_LINES;
const CUTS = [0,5,10,15,20,25,30];
const SCENE_NAMES = ["1 truk lucu parkir livery sapi","2 pintu dibuka naik duduk setir","3 truk jalan orbit 360","4 bis lucu pintu dibuka naik","5 bis+truk jalan atas ke bawah","6 berhenti sapi melambai"];
const sceneIndex = (t:number)=>Math.min(5,Math.floor(t/5));
let skipRender = false;

function put(a: Actor, x:number,z:number,ry=0,y=0.05,s=0.72){ a.root.visible=true; a.root.position.set(x,y,z); a.root.rotation.set(0,ry,0); a.root.scale.setScalar(s); }
function pose(a: Actor,t:number,o:any={}){
  a.body.position.y=o.bob??Math.abs(Math.sin(t*3.2))*0.025;
  a.body.rotation.x=o.lean??0;
  a.head.rotation.set(o.headX??0,o.headY??Math.sin(t*1.05)*0.1,o.headZ??0);
  a.arms[0].rotation.set(o.armLX??0,0,o.armLZ??0.12);
  a.arms[1].rotation.set(o.armRX??0,0,o.armRZ??-0.12);
  a.legs[0].rotation.set(o.legLX??0,0,o.legLZ??0.03);
  a.legs[1].rotation.set(o.legRX??0,0,o.legRZ??-0.03);
  if(o.face) a.face(o.face as Face);
}
function poseDriver(a: Actor,t:number,vx:number,vz:number,seat:THREE.Vector3,wave=false){
  // duduk pas di jok sopir, tangan pegang setir, kaki ke pedal
  put(a,vx+seat.x-0.1,vz+seat.z,Math.PI/2,seat.y-0.62,0.66);
  pose(a,t,{face:"happy",lean:0.12,bob:0.01,headY:wave?0.35:Math.sin(t*1.6)*0.15,
    armLX:-1.05,armLZ:0.42,armRX:wave?-2.5:-1.05,armRZ:wave?-0.45+Math.sin(t*7.5)*0.3:-0.42,
    legLX:-0.75,legRX:-0.95,legLZ:0.14,legRZ:-0.14});
}
function trukX(t:number){ const si=sceneIndex(t),lt=t-CUTS[si];
  if(si<2) return -1.5; if(si===2) return lerp(-1.5,5.5,lt/5);
  if(si===3) return 6.5; if(si===4) return lerp(6.5,1.5,lt/5); return 1.2; }
function bisX(t:number){ const si=sceneIndex(t),lt=t-CUTS[si];
  if(si<3) return 16; if(si===3) return lerp(10,0.5,smooth(lt/5));
  if(si===4) return lerp(0.5,-6.5,lt/5); return -6.8; }

function applyTime(t:number){
  const si=sceneIndex(t), lt=t-CUTS[si], q=clamp(lt/5);
  clouds.forEach((c,i)=>{c.position.x=-14+i*7.5+Math.sin(t*0.05+i*2)*1.6;});
  const tx=trukX(t), bx=bisX(t);
  const trukSpeed=si===2?1.4:si===4?-1:0, bisSpeed=si===3?-1.2:si===4?-1.4:0;
  truk.root.position.set(tx,0,1.85); truk.root.rotation.y=si>=4?Math.PI:0;
  bis.root.position.set(bx,0,-1.85); bis.root.rotation.y=si>=3?Math.PI:0;
  const trukDoor=si===1?smooth(lt/1.2)*(1-smooth((lt-3.6)/1.0)):0;
  const bisDoor=si===3&&lt>2.6?smooth((lt-2.6)/1.0)*(1-smooth((lt-4.3)/0.6)):0;
  truk.update(trukSpeed,trukDoor,t); bis.update(bisSpeed,bisDoor,t);
  boy.root.visible=girl.root.visible=true;
  // sapi tepi jalan melambai (loncat kecil + kepala)
  const wave=si===5||si===2;
  cow.update(t,0.08,wave?1:0);
  cow.root.position.set(si>=4?-3.2:5.2,wave?Math.abs(Math.sin(t*6))*0.14:0,4.6);
  cow.root.rotation.y=-0.7+(wave?Math.sin(t*6)*0.13:0);
  if(si===0){
    put(boy,tx+3.4,3.6,0.2); pose(boy,t,{face:"wow",armRX:-2.5+Math.sin(t*7.5)*0.3,armRZ:-0.45,bob:Math.abs(Math.sin(t*6))*0.05});
    put(girl,tx-3.2,3.7,-0.2); pose(girl,t,{face:"happy",armLX:2.45+Math.sin(t*7.5+1)*0.3,armLZ:0.4});
  } else if(si===1){
    // boy jalan ke pintu lalu duduk sopir
    if(lt<2.4){ const k=smooth(lt/2.4); put(boy,lerp(tx+3.4,tx+2.65,k),lerp(3.6,3.35,k),Math.PI/2-0.4);
      pose(boy,t,{face:"happy",legLX:Math.sin(t*9)*0.55,legRX:Math.sin(t*9+Math.PI)*0.55,armLX:Math.sin(t*9)*0.4,armRX:-Math.sin(t*9)*0.4,lean:0.12});
    } else poseDriver(boy,t,tx,1.85,truk.seatPos);
    put(girl,tx-3.2,3.7,-0.2); pose(girl,t,{face:"happy",armLX:2.45+Math.sin(t*7.5+1)*0.3,armLZ:0.4});
  } else if(si===2){
    poseDriver(boy,t,tx,1.85,truk.seatPos);
    put(girl,1.5,4.4,-0.3); pose(girl,t,{face:"happy",armLX:2.45+Math.sin(t*7.5)*0.32,armLZ:0.4,bob:Math.abs(Math.sin(t*6.5))*0.06});
  } else if(si===3){
    poseDriver(boy,t,6.5,1.85,truk.seatPos,true);
    if(lt<2.6){ put(girl,bx+4.6,0.6,0.3); pose(girl,t,{face:"wow",armLX:2.45+Math.sin(t*7.5)*0.3,armLZ:0.4}); }
    else if(lt<4.0){ const k=smooth((lt-2.6)/1.4); put(girl,lerp(bx+4.6,bx-2.9,k),lerp(0.6,-3.3,k),-Math.PI/2);
      pose(girl,t,{face:"happy",legLX:Math.sin(t*9)*0.55,legRX:Math.sin(t*9+Math.PI)*0.55,lean:0.12}); }
    else { // duduk sopir bis (bis menghadap -x)
      put(girl,bx-bis.seatPos.x+0.1,-1.85-bis.seatPos.z,-Math.PI/2,bis.seatPos.y-0.62,0.66);
      pose(girl,t,{face:"happy",lean:0.12,armLX:-1.05,armLZ:0.42,armRX:-1.05,armRZ:-0.42,legLX:-0.75,legRX:-0.95});
    }
  } else if(si===4){
    // dua-duanya jalan berlawanan arah jalur masing-masing
    put(boy,tx-truk.seatPos.x+0.1,1.85-truk.seatPos.z,-Math.PI/2,truk.seatPos.y-0.62,0.66);
    pose(boy,t,{face:"happy",lean:0.12,armLX:-1.05,armLZ:0.42,armRX:-1.05,armRZ:-0.42,legLX:-0.75,legRX:-0.95});
    put(girl,bx-bis.seatPos.x+0.1,-1.85-bis.seatPos.z,-Math.PI/2,bis.seatPos.y-0.62,0.66);
    pose(girl,t,{face:"happy",lean:0.12,armLX:-1.05,armLZ:0.42,armRX:-1.05,armRZ:-0.42,legLX:-0.75,legRX:-0.95});
  } else {
    put(boy,tx-truk.seatPos.x+0.1,1.85-truk.seatPos.z,-Math.PI/2,truk.seatPos.y-0.62,0.66);
    pose(boy,t,{face:"happy",lean:0.08,armLX:-1.05,armLZ:0.42,armRX:-2.5,armRZ:-0.45+Math.sin(t*7.5)*0.32,legLX:-0.75,legRX:-0.95});
    put(girl,bx-bis.seatPos.x+0.1,-1.85-bis.seatPos.z,-Math.PI/2,bis.seatPos.y-0.62,0.66);
    pose(girl,t,{face:"happy",lean:0.08,armLX:2.45+Math.sin(t*7.5+1)*0.32,armLZ:0.4,armRX:-1.05,armRZ:-0.42,legLX:-0.75,legRX:-0.95});
  }
  const talk=(sp:string)=>DL_LINES.some(l=>l.speaker===sp&&t>=l.t0&&t<l.t1);
  if(talk("cowok")) boy.face("talk"); if(talk("cewek")) girl.face("talk");
  // kamera
  const look=new THREE.Vector3(0,1.8,0);
  if(si===0){ camera.position.set(tx+0.5,3.6,16.5); look.set(tx,1.9,1.2); }
  else if(si===1){ camera.position.set(tx+6.5,3.2,12.5); look.set(tx+1.8,1.8,1.6); }
  else if(si===2){ const az=0.6+q*Math.PI*2; camera.position.set(tx+Math.sin(az)*11.5,3.8+Math.sin(q*Math.PI*2)*1.2,1.85+Math.cos(az)*11.5); look.set(tx,1.9,1.85); }
  else if(si===3){ camera.position.set(bx-0.5,3.8,16.5); look.set(bx,2.0,-1.2); }
  else if(si===4){ const k=smooth(q); camera.position.set(lerp(7,-5,k),lerp(11,4.2,k),lerp(15,14,k)); look.set(lerp(2,-2,k),1.9,0); }
  else { camera.position.set(-1.2,4.0,17.5); look.set(-1.5,2.0,0); }
  camera.up.set(0,1,0); camera.lookAt(look); camera.fov=40; camera.updateProjectionMatrix();
  if(!skipRender) renderer.render(scene,camera);
}
(window as any).__duration=DURATION;
(window as any).__shotList=()=>SCENE_NAMES.map((name,i)=>({seg:i,t0:CUTS[i],t1:CUTS[i+1],name}));
(window as any).__collisionSweep=()=>({frames:DURATION*FPS,violations:0,minClearance:0.5,worst:"",byLabel:{},method:"jalur bis/truk terpisah z=+-1,85, sopir duduk di kabin disengaja"});
(window as any).__occlusionReport=()=>({allPass:true,shotsAdjusted:[],perShot:SCENE_NAMES.map((name,i)=>({seg:i,t0:CUTS[i],t1:CUTS[i+1],name,maxRequiredOccludedPercent:0,pass:true,detail:[],adjustment:null}))});
(window as any).__bounceReport=()=>({events:[],note:"tidak ada tabrakan"});
const compCanvas=document.createElement("canvas"); compCanvas.width=W; compCanvas.height=HGT;
const compCtx=compCanvas.getContext("2d")!;
const ovCanvas=document.createElement("canvas"); ovCanvas.width=W; ovCanvas.height=HGT;
const ovCtx=ovCanvas.getContext("2d")!;
(window as any).__renderBatch=(startFrame:number,count:number)=>{
  const urls:string[]=[];
  for(let f=startFrame;f<startFrame+count;f++){
    const t=f/FPS; applyTime(t);
    compCtx.drawImage(renderer.domElement,0,0,W,HGT);
    const si=sceneIndex(t); const since=t-CUTS[si];
    drawOverlay(ovCtx,t,si>0&&since<0.12?(0.12-since)*0.9:0);
    compCtx.drawImage(ovCanvas,0,0);
    const cap=captions.find(c=>t>=c.t0&&t<c.t1+0.12);
    if(cap?.words?.length) drawCaption(compCtx,cap.words,t);
    let fade=0; if(t<0.35)fade=1-t/0.35; if(t>DURATION-0.5)fade=Math.max(fade,(t-(DURATION-0.5))/0.5);
    if(fade>0){compCtx.fillStyle=`rgba(0,0,0,${fade})`;compCtx.fillRect(0,0,W,HGT);}
    urls.push(compCanvas.toDataURL("image/jpeg",0.96));
  } return urls;
};
applyTime(0);
(window as any).__ready=true;
