import * as THREE from "three";
import type { GLTF } from "three/addons/loaders/GLTFLoader.js";

const ease = THREE.MathUtils.smoothstep;
const mix = THREE.MathUtils.lerp;
const sin = Math.sin;

export function pierVisitors(
  scene: THREE.Scene,
  view: THREE.OrthographicCamera,
  dolphin: GLTF,
  shadow: THREE.Group
) {
  const bird = scene.getObjectByName("Visitor")!;
  const wings = ["PortWing", "StarboardWing"].map((name) => bird.getObjectByName(name)!);
  const head = bird.getObjectByName("BirdHead")!;
  const swimmer = dolphin.scene;
  swimmer.scale.setScalar(14);
  const surface = new THREE.Plane(new THREE.Vector3(0, 1, 0), -563);
  swimmer.traverse((part) => {
    if (part instanceof THREE.Mesh) {
      part.material.clippingPlanes = [surface];
      part.material.color.multiply(new THREE.Color(0x7ccce7));
      part.material.metalness = 0;
      part.frustumCulled = false;
    }
  });
  scene.add(swimmer);
  const mixer = new THREE.AnimationMixer(swimmer);
  mixer.clipAction(dolphin.animations[0]).play();
  const tint = new THREE.MeshBasicMaterial({
    color: 0x215962,
    transparent: true,
    depthWrite: false,
  });
  const school = [0, 1, 2].map(() => {
    const fish = shadow.clone();
    fish.children.forEach((part) => ((part as THREE.Mesh).material = tint));
    scene.add(fish);
    return fish;
  });
  const rings = [0, 1, 2].map(() => {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.945, 1, 48),
      new THREE.MeshBasicMaterial({ color: 0xfff6db, transparent: true, depthWrite: false })
    );
    ring.visible = false;
    scene.add(ring);
    return ring;
  });
  let rippleAge = 2;
  function ripple(x: number, y: number) {
    rippleAge = 0;
    for (const ring of rings) ring.position.set(x, y, -398);
  }

  let timer = -5 - Math.random() * 3;
  let event = Math.floor(Math.random() * 3);
  const direction = Math.random() < 0.5 ? -1 : 1;
  function draw(dt: number, reduced: boolean) {
    rippleAge += dt;
    rings.forEach((ring, i) => {
      const k = (rippleAge - i * 0.13) / 0.96;
      ring.visible = !reduced && k >= 0 && k < 1;
      if (!ring.visible) return;
      ring.scale.set(10 + k * 99, 3 + k * 26, 1);
      ring.material.opacity = 0.88 * (1 - k);
    });
    timer += dt;
    if (timer > [2.5, 6.2, 5.2][event]) {
      timer = -6 - Math.random() * 6;
      event = (event + direction + 3) % 3;
    }
    const active = !reduced && timer >= 0;
    swimmer.visible = active && event === 0;
    bird.visible = active && event === 1;
    for (const fish of school) fish.visible = active && event === 2;
    if (!active) return;
    if (swimmer.visible) {
      // 海豚沿抛物线跃出，身体始终沿轨迹切线，水下部分用水面裁切。
      const k = timer / 2.5;
      const left = Math.max(view.left + 32, -448);
      const span = -130 - left;
      swimmer.position.set(left + span * k, 492 + 760 * k * (1 - k), -510);
      swimmer.rotation.set(0, Math.PI / 2, Math.atan2(760 * (1 - 2 * k), span), "ZXY");
      mixer.update(dt);
      if ((timer - dt < 0.25 && timer >= 0.25) || (timer - dt < 2.23 && timer >= 2.23))
        ripple(swimmer.position.x, 563);
    } else if (bird.visible) {
      const approach = 1 - ease(timer, 0, 1.85);
      const leave = ease(timer, 4.45, 6.2);
      const flying = approach + leave;
      const folded = ease(timer, 1.64, 2.24) * (1 - ease(timer, 4.15, 4.73));
      bird.position.set(
        300 + (view.right - 180) * flying,
        412 + 410 * flying + 5 * sin(timer * 11) * flying,
        -287
      );
      bird.rotation.y = -0.83 + 2.02 * ease(timer, 3.85, 4.55);
      head.rotation.y = 0.4 * sin(timer * 3);
      head.rotation.x = 0.3 * sin(timer * 5) * folded;
      wings.forEach((wing, i) => {
        const sign = i === 0 ? -1 : 1;
        wing.rotation.set(
          0,
          sign * 1.38 * folded,
          sign * mix(0.86 * sin(timer * 13), -0.17, folded),
          "YZX"
        );
      });
    } else {
      tint.opacity = 0.43 * ease(timer, 0, 0.65) * (1 - ease(timer, 4.4, 5.2));
      school.forEach((fish, i) => {
        const k = timer / 5.2;
        fish.position.set(
          mix(view.left - 46, 120, k) - 46 * i,
          435 + 19 * i + 6 * sin(timer * 3 + i),
          -480
        );
        fish.scale.setScalar(0.5 + i * 0.06);
        fish.rotation.z = 0.12 * sin(timer * 5 + i);
        fish.children[1].rotation.z = 0.45 * sin(timer * 15 + i);
      });
    }
  }
  function dispose() {
    mixer.stopAllAction();
    mixer.uncacheRoot(swimmer);
    swimmer.traverse((part) => {
      if (part instanceof THREE.SkinnedMesh) part.skeleton.dispose();
      if (part instanceof THREE.Mesh) part.material.dispose();
    });
    tint.dispose();
    rings.forEach((ring) => ring.material.dispose());
  }
  return { draw, ripple, dispose };
}
