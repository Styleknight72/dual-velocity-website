import * as THREE from 'three';
import {OrbitControls} from './vendor/examples/jsm/controls/OrbitControls.js';
import {GLTFLoader} from './vendor/examples/jsm/loaders/GLTFLoader.js';
const $=s=>document.querySelector(s), viewport=$('#viewport'), status=$('#status');
const renderer=new THREE.WebGLRenderer({antialias:true,alpha:true}); renderer.setPixelRatio(Math.min(devicePixelRatio,2)); renderer.outputColorSpace=THREE.SRGBColorSpace; renderer.toneMapping=THREE.ACESFilmicToneMapping; renderer.toneMappingExposure=1.1; viewport.append(renderer.domElement);
const scene=new THREE.Scene(), camera=new THREE.PerspectiveCamera(42,1,.001,10000); camera.position.set(4,2.5,5);
scene.add(new THREE.HemisphereLight(0xffffff,0x5a6470,2)); const key=new THREE.DirectionalLight(0xffffff,3); key.position.set(3,6,4); scene.add(key); const fill=new THREE.DirectionalLight(0xb8d3ff,1.5); fill.position.set(-4,2,-3); scene.add(fill);
const controls=new OrbitControls(camera,renderer.domElement); controls.enableDamping=true; controls.screenSpacePanning=true; controls.touches.ONE=THREE.TOUCH.ROTATE; controls.touches.TWO=THREE.TOUCH.DOLLY_PAN;
let model=null, mode='material', currentUrl=null, loadToken=0; const original=new Map(); const clay=new THREE.MeshStandardMaterial({color:0xb3b5b7,roughness:.75,side:THREE.DoubleSide}); const wire=new THREE.MeshBasicMaterial({color:0xe6d19b,wireframe:true,side:THREE.DoubleSide});
function resize(){const w=viewport.clientWidth,h=viewport.clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();updateCropGuide()} new ResizeObserver(resize).observe(viewport);resize();
function animate(){requestAnimationFrame(animate);controls.update();renderer.render(scene,camera)}animate();
function setMode(v){mode=v; if(model)model.traverse(o=>{if(o.isMesh && original.has(o))o.material=v==='material'?original.get(o):v==='clay'?clay:wire});document.querySelectorAll('[data-mode]').forEach(b=>{const on=b.dataset.mode===v;b.classList.toggle('selected',on);b.setAttribute('aria-pressed',String(on))})}
function dispose(root){const mats=new Set(),textures=new Set(),geos=new Set();root.traverse(o=>{if(o.geometry)geos.add(o.geometry);const m=original.get(o);for(const mat of (Array.isArray(m)?m:[m]))if(mat)mats.add(mat)});for(const m of mats){for(const v of Object.values(m))if(v?.isTexture)textures.add(v);m.dispose()}for(const t of textures){if(t.source?.data?.close)t.source.data.close();t.dispose()}for(const g of geos)g.dispose();original.clear()}
function frame(){if(!model)return;model.updateWorldMatrix(true,true);const box=new THREE.Box3();model.traverse(o=>{if(o.isMesh&&o.visible&&!o.name.startsWith('Showcase | stage'))box.expandByObject(o)});if(box.isEmpty())box.setFromObject(model);if(box.isEmpty())throw Error('No visible geometry found.');const center=box.getCenter(new THREE.Vector3()),size=box.getSize(new THREE.Vector3()),radius=Math.max(size.x,size.y,size.z,0.001);controls.target.copy(center);const distance=radius/(2*Math.tan(THREE.MathUtils.degToRad(camera.fov/2)))*1.5/Math.min(1,camera.aspect); camera.position.copy(center).add(new THREE.Vector3(1,.55,1).normalize().multiplyScalar(distance));camera.near=Math.max(distance/10000,.00001);camera.far=distance*100;camera.updateProjectionMatrix();controls.minDistance=radius*.015;controls.maxDistance=radius*50;controls.update()}
async function load(file){if(!file)return;if(!file.name.toLowerCase().endsWith('.glb')){status.textContent='Choose a .glb file. Blender .blend files need exporting first.';return}const token=++loadToken;status.textContent='Opening model…';const url=URL.createObjectURL(file);try{const gltf=await new GLTFLoader().loadAsync(url);if(token!==loadToken){gltf.scene.traverse(o=>{o.geometry?.dispose();const ms=Array.isArray(o.material)?o.material:[o.material];ms.forEach(m=>m?.dispose())});return}if(model){scene.remove(model);dispose(model)}if(currentUrl)URL.revokeObjectURL(currentUrl);currentUrl=url;model=gltf.scene;model.traverse(o=>{if(o.isMesh)original.set(o,o.material)});scene.add(model);frame();setMode('material');$('#model-name').textContent=file.name;$('#empty').hidden=true;$('#reset').disabled=false;$('#take-photo').disabled=false;updateCropGuide();document.querySelectorAll('[data-mode]').forEach(b=>b.disabled=false);status.textContent=''}catch(e){console.error(e);status.textContent='Could not open this model. Try another GLB file.';URL.revokeObjectURL(url)}finally{if(token!==loadToken)URL.revokeObjectURL(url)}}
$('#open').onclick=$('#open-empty').onclick=()=>$('#file').click();$('#file').onchange=e=>{load(e.target.files[0]);e.target.value=''};$('#reset').onclick=frame;document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>setMode(b.dataset.mode));
if('serviceWorker'in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});

async function loadDefault(){
 const token=++loadToken; const parts=[]; status.textContent='Loading the DV1000… 0%';
 try { for(let i=0;i<14;i++){ if(token!==loadToken)return; const response=await fetch(new URL('./model/v2/dv1000.part'+String(i).padStart(2,'0'),import.meta.url)); if(!response.ok)throw new Error('Model download failed'); parts.push(await response.arrayBuffer()); if(token!==loadToken)return; status.textContent='Loading the DV1000… '+Math.round((i+1)/14*100)+'%'; }
 if(token!==loadToken)return; status.textContent='Preparing the DV1000…'; await load(new File(parts,'DV1000.glb',{type:'model/gltf-binary'}));
 }catch(error){if(token===loadToken){console.error(error);status.textContent='The DV1000 could not load. Refresh to try again, or open your own model.';}}
}
loadDefault();


// Center crop matching the full screen shape; the guide and JPEG use the same rectangle.
function getCaptureCrop(width,height){
 if(!$('#phone-crop').checked)return {x:0,y:0,width,height};
 const sw=window.screen.width,sh=window.screen.height;
 if(!sw||!sh)return {x:0,y:0,width,height};
 const short=Math.min(sw,sh),long=Math.max(sw,sh);
 const landscape=window.innerWidth>window.innerHeight;
 const ratio=landscape?long/short:short/long;
 let w=width,h=height;if(width/height>ratio)w=height*ratio;else h=width/ratio;
 return {x:(width-w)/2,y:(height-h)/2,width:w,height:h};
}
function updateCropGuide(){
 const guide=$('#crop-guide');if(!guide)return;$('#photo-crop-hint').hidden=!$('#phone-crop').checked;
 const w=viewport.clientWidth,h=viewport.clientHeight;
 if(!model||!$('#phone-crop').checked||!w||!h){guide.hidden=true;return;}
 const crop=getCaptureCrop(w,h);guide.hidden=false;
 guide.style.left=crop.x+'px';guide.style.top=crop.y+'px';guide.style.width=crop.width+'px';guide.style.height=crop.height+'px';
}
$('#phone-crop').addEventListener('change',updateCropGuide);
window.addEventListener('orientationchange',()=>requestAnimationFrame(resize));

// Render the current view at higher resolution, then offer it as a JPEG.
let photoUrl=null,photoFile=null;
const photoDialog=$('#photo-dialog');
function canvasJpeg(canvas,quality){return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error('JPEG creation failed')),'image/jpeg',quality));}
async function takePhoto(){
 if(!model)return;
 const button=$('#take-photo');button.disabled=true;status.textContent='Preparing photo…';
 let imageCanvas;
 try{
  const width=viewport.clientWidth,height=viewport.clientHeight;if(!width||!height)throw new Error('The viewer has no size.');
  const gl=renderer.getContext(), limits=gl.getParameter(gl.MAX_VIEWPORT_DIMS);
  const limit=Math.min(4096,gl.getParameter(gl.MAX_RENDERBUFFER_SIZE),limits[0],limits[1]);
  const crop=getCaptureCrop(width,height);
  const scale=Math.min(limit/Math.max(crop.width,crop.height),Math.sqrt(12000000/(crop.width*crop.height)));
  const outWidth=Math.max(1,Math.floor(crop.width*scale)),outHeight=Math.max(1,Math.floor(crop.height*scale));
  const previousSize=renderer.getSize(new THREE.Vector2()),previousRatio=renderer.getPixelRatio();
  imageCanvas=document.createElement('canvas');imageCanvas.width=outWidth;imageCanvas.height=outHeight;
  const context=imageCanvas.getContext('2d',{alpha:false});if(!context)throw new Error('Unable to prepare photo.');
  const gradient=context.createLinearGradient(0,-crop.y/crop.height*outHeight,0,(height-crop.y)/crop.height*outHeight);gradient.addColorStop(0,'#242d35');gradient.addColorStop(1,'#11171c');context.fillStyle=gradient;context.fillRect(0,0,outWidth,outHeight);
  const previousAspect=camera.aspect,previousView=camera.view?{...camera.view}:null;
  try{
   renderer.setPixelRatio(1);
   const tileSize=Math.min(1536,limit);
   for(let y=0;y<outHeight;y+=tileSize){for(let x=0;x<outWidth;x+=tileSize){
    const tw=Math.min(tileSize,outWidth-x),th=Math.min(tileSize,outHeight-y);
    camera.setViewOffset(width,height,crop.x+x/outWidth*crop.width,crop.y+y/outHeight*crop.height,tw/outWidth*crop.width,th/outHeight*crop.height);
    renderer.setSize(tw,th,false);renderer.render(scene,camera);
    context.drawImage(renderer.domElement,0,0,tw,th,x,y,tw,th);
   }}
  }finally{
   if(previousView&&previousView.enabled)camera.setViewOffset(previousView.fullWidth,previousView.fullHeight,previousView.offsetX,previousView.offsetY,previousView.width,previousView.height);
   else camera.clearViewOffset();
   camera.aspect=previousAspect;camera.updateProjectionMatrix();
   renderer.setPixelRatio(previousRatio);renderer.setSize(previousSize.x,previousSize.y,false);renderer.render(scene,camera);
  }
  const blob=await canvasJpeg(imageCanvas,.95);if(photoUrl)URL.revokeObjectURL(photoUrl);
  photoFile=new File([blob],'StyleKnight-3D.jpg',{type:'image/jpeg'});photoUrl=URL.createObjectURL(photoFile);
  $('#photo-preview').src=photoUrl;$('#download-photo').href=photoUrl;$('#photo-details').textContent=outWidth+' × '+outHeight+' pixels · JPEG';$('#photo-error').textContent='';
  const supportsShare=!!(navigator.share&&navigator.canShare&&navigator.canShare({files:[photoFile]}));$('#share-photo').hidden=!supportsShare;
  photoDialog.hidden=false;$('#close-photo').focus();status.textContent='';
 }catch(error){console.error(error);status.textContent='Could not make a photo. Please try again.';}
 finally{button.disabled=!model;if(imageCanvas){imageCanvas.width=1;imageCanvas.height=1;}}
}
$('#take-photo').addEventListener('click',takePhoto);
$('#share-photo').addEventListener('click',async()=>{if(!photoFile)return;try{await navigator.share({files:[photoFile]});$('#photo-error').textContent='';}catch(error){if(error.name!=='AbortError')$('#photo-error').textContent='Could not open sharing. Try Download JPEG.';}});
$('#close-photo').addEventListener('click',()=>{photoDialog.hidden=true;if(photoUrl)URL.revokeObjectURL(photoUrl);photoUrl=null;photoFile=null;$('#photo-preview').removeAttribute('src');$('#download-photo').removeAttribute('href');$('#take-photo').focus();});
