const scene=document.querySelector('.scene'),sceneImage=document.querySelector('.scene-image'),wrap=document.querySelector('#dialWrap'),surface=document.querySelector('#dialSurface'),holes=document.querySelector('#holes'),display=document.querySelector('#numberDisplay'),status=document.querySelector('#status'),modelName=document.querySelector('#modelName'),referenceVideo=document.querySelector('#referenceVideo');
// Real Chinese/European dial: 1 starts at upper-right; values increase counter-clockwise toward 0 at lower-right.
const numbers=[1,2,3,4,5,6,7,8,9,0],radius=120,startAngle=-32,step=-30,stopAngle=48,fineStep=6;
// Geometry is measured in source-image pixels. Runtime alignment scales each image so its
// recess center and diameter stay locked to the responsive interactive dial.
const themes=[
  {id:'bakelite',name:'黑色胶木 · 1960s',image:'assets/source/front-black-v1.png',geometry:{width:1024,height:1536,recessX:512,recessY:888,recessDiameter:566},recessToDialRatio:1.16,rate:1,gain:.72},
  {id:'ivory',name:'奶白塑料 · 上海牌',image:'assets/source/front-ivory-v1.png',geometry:{width:1024,height:1536,recessX:696,recessY:823,recessDiameter:365},recessToDialRatio:1.16,rate:1.1,gain:.65},
  {id:'red',name:'红色胶木 · 复古款',image:'assets/source/front-red-v1.png',geometry:{width:1024,height:1536,recessX:668,recessY:746,recessDiameter:446},recessToDialRatio:1.16,rate:.9,gain:.76}
];
const sampleUrls=['ratchet-01.m4a','ratchet-02.m4a','ratchet-03.m4a','ratchet-04.m4a','stop-hit.m4a','end-hit.m4a'].map(x=>'assets/audio/bakelite/'+x);
let angle=0,active=-1,pendingNumber=null,dragging=false,pointerAngle=0,maxAngle=0,lastTime=0,toothMark=0,raf=0,dialed='',audio=null,buffers=[],soundOn=true,hapticOn=true,themeIndex=0,stopPlayed=false;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function alignBackgroundToDial(){
  const theme=themes[themeIndex],dialRect=wrap.getBoundingClientRect(),sceneRect=scene.getBoundingClientRect();
  if(!dialRect.width||!sceneRect.width)return;
  const scale=dialRect.width*theme.recessToDialRatio/theme.geometry.recessDiameter;
  const centerX=dialRect.left-sceneRect.left+dialRect.width/2;
  const centerY=dialRect.top-sceneRect.top+dialRect.height/2;
  sceneImage.style.width=`${theme.geometry.width*scale}px`;
  sceneImage.style.height=`${theme.geometry.height*scale}px`;
  sceneImage.style.left=`${centerX-theme.geometry.recessX*scale}px`;
  sceneImage.style.top=`${centerY-theme.geometry.recessY*scale}px`;
  sceneImage.style.setProperty('--phone-image',`url("${theme.image}")`);
}
function applyTheme(index,{announce=false}={}){
  themeIndex=index;
  const theme=themes[themeIndex];
  scene.dataset.theme=theme.id;
  modelName.textContent=theme.name;
  alignBackgroundToDial();
  if(announce){display.textContent='—';status.textContent='已切换型号：'+theme.name}
}
function render(){numbers.forEach((n,i)=>{const a=(startAngle+i*step)*Math.PI/180,x=190+radius*Math.cos(a),y=190+radius*Math.sin(a),el=document.createElement('div');el.className='hole';el.textContent=n;el.dataset.index=i;el.style.left=`${x/380*100}%`;el.style.top=`${y/380*100}%`;el.addEventListener('pointerdown',down);holes.appendChild(el)})}
function pointAngle(e){const r=wrap.getBoundingClientRect();let a=Math.atan2(e.clientY-(r.top+r.height/2),e.clientX-(r.left+r.width/2))*180/Math.PI;return a<0?a+360:a}
async function ensureAudio(){if(audio){if(audio.state==='suspended')await audio.resume();return}const C=window.AudioContext||window.webkitAudioContext;if(!C)return;audio=new C();buffers=await Promise.all(sampleUrls.map(async u=>{try{const r=await fetch(u);return await audio.decodeAudioData(await r.arrayBuffer())}catch{return null}}))}
function sample(index,rate=1,gain=1){if(!soundOn||!audio||!buffers[index])return;const t=themes[themeIndex],s=audio.createBufferSource(),g=audio.createGain(),filter=audio.createBiquadFilter();s.buffer=buffers[index];s.playbackRate.value=rate*t.rate;g.gain.value=gain*t.gain;filter.type='lowpass';filter.frequency.value=themeIndex===1?7600:themeIndex===2?5700:6400;s.connect(filter).connect(g).connect(audio.destination);s.start()}
function tick(heavy=false){sample(Math.floor(Math.random()*4),heavy?.96:1+Math.random()*.06-.03,heavy?.52:.32);pulse(heavy?6:2);jolt(heavy)}
function jolt(heavy=false){scene.classList.remove('rattle','heavy');void scene.offsetWidth;scene.classList.add(heavy?'heavy':'rattle')}
function pulse(ms){if(hapticOn&&navigator.vibrate)navigator.vibrate(ms)}
async function down(e){e.preventDefault();if(dragging)return;await ensureAudio();active=+e.currentTarget.dataset.index;pendingNumber=numbers[active];maxAngle=(stopAngle-startAngle)+active*Math.abs(step);angle=0;pointerAngle=pointAngle(e);toothMark=0;dragging=true;stopPlayed=false;e.currentTarget.setPointerCapture(e.pointerId);status.textContent='继续顺时针拨到挡片';wrap.addEventListener('pointermove',move);wrap.addEventListener('pointerup',up,{once:true});wrap.addEventListener('pointercancel',up,{once:true})}
function apply(){surface.style.transform=`rotate(${angle}deg)`;holes.style.transform=`rotate(${angle}deg)`}
function move(e){if(!dragging)return;let a=pointAngle(e),d=a-pointerAngle;if(d>180)d-=360;if(d<-180)d+=360;pointerAngle=a;angle=clamp(angle+d,0,maxAngle);apply();if(angle>=maxAngle-1&&!stopPlayed){stopPlayed=true;sample(4,1,.85);pulse(9);jolt(true);status.textContent='挡片已触底，松手回弹'}}
function up(e){if(!dragging)return;dragging=false;wrap.removeEventListener('pointermove',move);try{wrap.releasePointerCapture(e.pointerId)}catch{};returning=angle>=maxAngle-14;status.textContent=returning?'棘轮回弹中…':'拨动未到底';cancelAnimationFrame(raf);lastTime=performance.now();toothMark=angle;raf=requestAnimationFrame(returnFrame)}
let returning=false;
function returnFrame(now){const dt=Math.min(34,now-lastTime);lastTime=now;const speed=clamp(.72+(angle/Math.max(1,maxAngle))*1.05,.72,1.75);angle-=speed*dt*.06;if(angle<=0){angle=0;apply();if(returning){dialed+=pendingNumber;display.textContent=dialed}sample(5,1,.9);pulse(14);jolt(true);status.textContent='按住一个孔，顺时针拨到挡片';return}while(toothMark-angle>=fineStep){toothMark-=fineStep;tick(Math.round(toothMark)%30<fineStep)}apply();raf=requestAnimationFrame(returnFrame)}
document.querySelector('#clearButton').addEventListener('click',()=>{dialed='';display.textContent='—';status.textContent='已清除，按住一个孔开始拨号';pulse(7)});
document.querySelector('#themeToggle').addEventListener('click',async()=>{await ensureAudio();applyTheme((themeIndex+1)%themes.length,{announce:true});sample(5,.85,.4)});
document.querySelector('#videoToggle').addEventListener('click',()=>{referenceVideo.classList.toggle('visible');if(referenceVideo.classList.contains('visible'))referenceVideo.play().catch(()=>{});else referenceVideo.pause()});
document.querySelector('#soundToggle').addEventListener('click',e=>{soundOn=!soundOn;e.currentTarget.classList.toggle('off',!soundOn)});document.querySelector('#hapticToggle').addEventListener('click',e=>{hapticOn=!hapticOn;e.currentTarget.classList.toggle('off',!hapticOn)});
const alignmentObserver=new ResizeObserver(()=>alignBackgroundToDial());
alignmentObserver.observe(scene);alignmentObserver.observe(wrap);
window.addEventListener('orientationchange',alignBackgroundToDial);
render();applyTheme(0);
