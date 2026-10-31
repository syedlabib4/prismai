import * as THREE from './vendor/three.module.js';
import {OrbitControls} from './vendor/OrbitControls.js';
import {VRButton} from './vendor/VRButton.js';
export function mountScene(container,config,onSelect){
  const scene=new THREE.Scene();scene.background=new THREE.Color(config.background||'#f1eef9');
  const camera=new THREE.PerspectiveCamera(55,1,.1,200);camera.position.set(6,5,9);
  let renderer;try{renderer=new THREE.WebGLRenderer({antialias:true,alpha:false});}catch{container.textContent='WebGL is unavailable. Enable hardware acceleration or use a WebGL-capable browser to view this scene.';return ()=>{}}
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.xr.enabled=true;renderer.setSize(container.clientWidth,440);renderer.domElement.tabIndex=0;renderer.domElement.setAttribute('aria-label','Interactive 3D scene; drag to orbit and scroll to zoom');container.appendChild(renderer.domElement);
  const controls=new OrbitControls(camera,renderer.domElement);controls.target.set(0,1,0);controls.enableDamping=true;controls.update();
  scene.add(new THREE.HemisphereLight(0xffffff,0x817692,2.3));const light=new THREE.DirectionalLight(0xffffff,2);light.position.set(5,8,6);scene.add(light);
  const floor=new THREE.Mesh(new THREE.PlaneGeometry(60,60),new THREE.MeshStandardMaterial({color:0xe6e1f0,roughness:.95}));floor.rotation.x=-Math.PI/2;floor.position.y=-.02;scene.add(floor);scene.add(new THREE.GridHelper(40,40,0xc4b9df,0xd9d1e9));
  const meshes=[];
  function geometry(type){return type==='sphere'?new THREE.SphereGeometry(.5,32,24):type==='cylinder'?new THREE.CylinderGeometry(.5,.5,1,32):type==='cone'?new THREE.ConeGeometry(.5,1,32):type==='torus'?new THREE.TorusGeometry(.4,.15,16,48):new THREE.BoxGeometry(1,1,1)}
  for(const item of config.objects){const mesh=new THREE.Mesh(geometry(item.type),new THREE.MeshStandardMaterial({color:item.color,roughness:.35,metalness:.1}));mesh.position.fromArray(item.position);mesh.scale.fromArray(item.scale);mesh.rotation.set(...item.rotation.map(THREE.MathUtils.degToRad));mesh.userData.item=item;meshes.push(mesh);scene.add(mesh)}
  const raycaster=new THREE.Raycaster(),pointer=new THREE.Vector2();const select=e=>{const rect=renderer.domElement.getBoundingClientRect();pointer.set((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1);raycaster.setFromCamera(pointer,camera);const hit=raycaster.intersectObjects(meshes)[0];if(hit)onSelect(meshes.indexOf(hit.object))};renderer.domElement.addEventListener('pointerdown',select);
  const vr=VRButton.createButton(renderer);vr.style.position='relative';vr.style.left='auto';vr.style.bottom='auto';vr.style.width='180px';vr.style.margin='12px auto';vr.style.display='block';vr.style.color='#5c487f';vr.style.borderColor='#9a8ab7';container.appendChild(vr);
  const controller=renderer.xr.getController(0);const points=[new THREE.Vector3(0,0,0),new THREE.Vector3(0,0,-5)];controller.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(points),new THREE.LineBasicMaterial({color:0x8874d8})));scene.add(controller);
  const resize=new ResizeObserver(()=>{if(!container.isConnected)return;const width=container.clientWidth||600;camera.aspect=width/440;camera.updateProjectionMatrix();renderer.setSize(width,440)});resize.observe(container);
  let previous=0,elapsed=0;
  renderer.setAnimationLoop(time=>{const delta=previous?Math.min((time-previous)/1000,.1):0;previous=time;elapsed+=delta;for(const mesh of meshes){const item=mesh.userData.item;if(item.animation==='spin')mesh.rotation.y+=delta*.7;if(item.animation==='bounce')mesh.position.y=item.position[1]+Math.abs(Math.sin(elapsed*2))*.7;if(item.animation==='orbit'){mesh.position.x=item.position[0]*Math.cos(elapsed*.4)-item.position[2]*Math.sin(elapsed*.4);mesh.position.z=item.position[0]*Math.sin(elapsed*.4)+item.position[2]*Math.cos(elapsed*.4)}}controls.update();renderer.render(scene,camera)});
  return ()=>{resize.disconnect();renderer.setAnimationLoop(null);renderer.xr.getSession()?.end().catch(()=>{});controls.dispose();renderer.domElement.removeEventListener('pointerdown',select);scene.traverse(object=>{object.geometry?.dispose();if(object.material){for(const material of Array.isArray(object.material)?object.material:[object.material])material.dispose()}});renderer.dispose();container.replaceChildren()};
}
