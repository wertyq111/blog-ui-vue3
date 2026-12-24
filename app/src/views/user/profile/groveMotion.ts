import * as THREE from "three";

const V = THREE.Vector3;
const { sin, cos, PI } = Math;
const ramp = (t: number, from: number, to: number) => THREE.MathUtils.smoothstep(t, from, to);
const at = (node: THREE.Object3D) => node.getWorldPosition(new V());
const inverse = (node: THREE.Object3D) => node.getWorldQuaternion(new THREE.Quaternion()).invert();

// 用两段骨骼的位置求关节角度。手腕追随目标，脚踝固定在地面。
function limb(
  upper: THREE.Object3D,
  elbow: THREE.Object3D,
  wrist: THREE.Object3D,
  bend: THREE.Vector3
) {
  const a = elbow.position.length();
  const b = wrist.position.length();
  const first = elbow.position.clone().normalize();
  const second = wrist.position.clone().normalize();
  const reach = (target: THREE.Vector3, weight: number) => {
    upper.quaternion.identity();
    elbow.quaternion.identity();
    if (!weight) return;
    const end = upper.worldToLocal(target);
    const length = THREE.MathUtils.clamp(end.length(), Math.abs(a - b) + 0.00001, a + b);
    const axis = end.normalize();
    const along = (a * a - b * b + length * length) / (2 * length);
    const pole = bend.clone();
    pole.addScaledVector(axis, -pole.dot(axis)).normalize();
    const joint = axis
      .clone()
      .multiplyScalar(along)
      .addScaledVector(pole, Math.sqrt(Math.max(0, a * a - along * along)));
    const turn = new THREE.Quaternion().setFromUnitVectors(first, joint.clone().normalize());
    const lower = axis
      .multiplyScalar(length)
      .sub(joint)
      .normalize()
      .applyQuaternion(turn.clone().invert());
    upper.quaternion.slerp(turn, weight);
    elbow.quaternion.slerp(new THREE.Quaternion().setFromUnitVectors(second, lower), weight);
  };
  return { reach, wrist, upper, elbow };
}

export function groveMotion(scene: THREE.Scene, garden: boolean) {
  const part = (name: string) => scene.getObjectByName(name)!;
  const hero = part("Hero"),
    head = part("HairAndFace"),
    body = part("Jacket");
  const left = limb(
    part("FreeArm"),
    part("FreeElbow"),
    part("FreeHand"),
    new V(-0.65, -0.8, -0.55)
  );
  const right = limb(part("Shoulder"), part("Elbow"), part("Grip"), new V(0.65, -0.8, -0.55));
  const prop = part(garden ? "Can" : "Basket");
  const target = part(garden ? "Bloom" : "Harvest");
  const feet = ["Left", "Right"].map((name, i) => {
    const leg = limb(
      part(name + "Hip"),
      part(name + "Shin"),
      part(name + "Shoe"),
      new V(i ? 0.29 : -0.29, 0, 1)
    );
    return { ...leg, planted: at(leg.wrist) };
  });
  const home = hero.position.clone(),
    origin = target.position.clone();
  const scale = hero.scale.x,
    waist = body.position.y;
  const local = (x: number, y: number, z: number) => new V(x, y, z).multiplyScalar(scale).add(home);

  // 每滴水只在离开喷头时取一次位置，之后按抛物线运动。最后几滴会迟于回壶落下。
  const nozzle = garden ? part("Nozzle") : null;
  const drops = garden
    ? new THREE.InstancedMesh(
        new THREE.SphereGeometry(1, 7, 5),
        new THREE.MeshBasicMaterial({ color: 0xc0f3ff, transparent: true, opacity: 0.87 }),
        60
      )
    : null;
  if (drops) {
    drops.frustumCulled = false;
    scene.add(drops);
  }
  const spray = Array.from({ length: drops?.count ?? 0 }, () => ({
    source: new V(),
    launched: -1,
  }));
  const drop = new THREE.Object3D();
  function water(t: number) {
    const lift = ramp(t, 0.23, 1.26) - ramp(t, 3.84, 4.94);
    const tilt = ramp(t, 0.89, 1.63) - ramp(t, 3.38, 4.04);
    const sweep = sin((t - 1.4) * 3.28) * tilt;
    const swing = sin(PI * lift);
    const handle = local(
      -188 - 18 * swing + 8 * sweep,
      315 + 37 * tilt + 7 * sweep,
      107 + 22 * tilt
    );
    left.reach(handle, lift);
    prop.quaternion.copy(inverse(left.wrist));
    prop.rotateZ(0.84 * tilt + 0.032 * sweep + 0.11 * swing * (t < 2 ? -1 : 1));
    right.upper.rotation.z += 0.16 * lift + 0.042 * sweep;
    right.elbow.rotation.x += 0.18 * lift;
    const tip = at(nozzle!);
    const rain = drops!;
    rain.visible = t > 1.33 && t < 4.17;
    if (!rain.visible) for (const d of spray) d.launched = -1;
    else {
      spray.forEach((d, i) => {
        const elapsed = t - 1.36 - i * 0.008;
        const launch = Math.floor(elapsed / 0.48);
        const born = 1.36 + launch * 0.48 + i * 0.008;
        const dt = elapsed - launch * 0.48;
        if (launch >= 0 && d.launched !== launch) {
          d.source.copy(tip);
          d.launched = launch;
        }
        const dx = ((i % 5) - 2) * 7,
          dz = cos(i * 2.4) * 16;
        const speed = (origin.x + dx - d.source.x) / 0.46;
        drop.position.set(
          d.source.x + speed * dt + dx * 0.2,
          d.source.y - 28 * dt - 535 * dt * dt,
          d.source.z + ((origin.z + dz - d.source.z) * dt) / 0.46
        );
        const live = launch >= 0 && born <= 3.63 && drop.position.y > origin.y + 8;
        const size = live ? 1.85 + 0.46 * sin(i) : 0;
        drop.scale.set(size, size * (1.48 + dt * 1.7), size);
        drop.rotation.z = Math.atan2(speed, 28 + 1070 * dt);
        drop.updateMatrix();
        rain.setMatrixAt(i, drop.matrix);
      });
      rain.instanceMatrix.needsUpdate = true;
    }
    const bloom = ramp(t, 1.79, 3.86) - ramp(t, 4.98, 5.86);
    const pressure = ramp(t, 1.73, 1.95) - ramp(t, 3.85, 4.36);
    target.scale.setScalar(0.68 + 0.41 * bloom - 0.024 * pressure * sin(12 * t));
    target.rotation.z =
      (0.054 * sin(t * 9) - 0.069) * pressure + 0.05 * sin(16 * t) * sin(PI * bloom);
  }

  // 篮内只展示最近一次采摘。原菇落稳后留在篮里，下一朵才从地面长出。
  const landing = garden ? null : part("Landing");
  const spare = garden ? null : target.clone();
  if (spare) {
    spare.visible = false;
    scene.add(spare);
  }
  let harvest = target,
    previous = spare;
  let delivered = false;
  function gather(t: number, crouch: number) {
    if (delivered && t < 0.25) {
      previous = harvest;
      harvest = previous === target ? spare! : target;
      harvest.scale.setScalar(1);
      harvest.quaternion.identity();
      delivered = false;
    }
    const pull = ramp(t, 1.66, 2.24);
    const stand = ramp(t, 1.95, 2.95);
    const meet = ramp(t, 2.48, 3.69) - ramp(t, 4.78, 5.66);
    const carry = ramp(t, 2.91, 3.91);
    const lower = ramp(t, 3.89, 4.34);
    const release = ramp(t, 4.31, 4.52);
    const retract = ramp(t, 4.42, 5.27);
    const reach = ramp(t, 0.42, 1.32) - ramp(t, 5.06, 5.77);
    // 下蹲时另一只手向外送篮，起身后再把篮口移到胸前。
    const basket = local(166, 244, 12)
      .lerp(local(142, 198, 141), crouch)
      .lerp(local(108, 308, 114), meet);
    right.reach(basket, Math.max(crouch, meet));
    right.wrist.quaternion.identity().slerp(inverse(right.elbow), meet * 0.72);
    prop.quaternion.copy(inverse(right.wrist));
    prop.rotateZ(-0.16 * crouch - 0.24 * meet + 0.065 * sin(2 * PI * stand));
    prop.rotateX(-0.09 * crouch + 0.085 * meet);
    const into = at(landing!);
    const hold = new V(-30, 30, 4);
    const pick = origin.clone().add(hold);
    // 手掌先接触菌盖，再轻扭拔起。手越过篮沿才下降，松手后从左侧退出。
    const twist = ramp(t, 1.34, 1.63) - pull;
    const goal = pick.add(new V(-4 * twist, 39 * pull - 3 * twist, 9 * pull));
    goal.lerp(local(-149, 323, 132), stand);
    goal.lerp(
      into
        .clone()
        .add(hold)
        .add(new V(-3, 87 - 72 * lower, 36 - 31 * lower)),
      carry
    );
    goal.y += 22 * sin(PI * carry);
    goal.lerp(local(-120, 301, 124), retract);
    goal.y += 26 * sin(PI * retract);
    if (reach > 0) left.reach(goal, reach);
    if (delivered) return;
    // 再次采摘时，篮中的上一朵沿篮壁滑向右侧，腾出落点。
    if (previous!.parent === landing) {
      previous!.position.set(42 * lower, -16 * lower, -24 * lower);
    }
    const press = ramp(t, 1.31, 1.41);
    const held = at(left.wrist).sub(hold);
    harvest.visible = true;
    harvest.position
      .copy(origin)
      .lerp(held, press)
      .lerp(into, release * release);
    harvest.rotation.z = 0.13 * twist - 0.1 * sin(PI * stand) - 0.17 * carry;
    if (release === 1) {
      landing!.attach(harvest);
      harvest.position.set(0, 0, 0);
      scene.add(previous!);
      delivered = true;
    }
  }
  function draw(clock: number, t: number, wave: number, gaze: THREE.Vector2, reduced: boolean) {
    const breath = sin(clock * 1.94);
    const greeting = ramp(wave, 0, 0.48) - ramp(wave, 1.59, 2.15);
    const action = ramp(t, 0, 0.48) - ramp(t, 4.99, 5.74);
    const look = garden ? 0 : ramp(t, 2.67, 3.55) - ramp(t, 4.76, 5.53);
    const crouch = garden ? 0 : ramp(t, 0.29, 1.32) - ramp(t, 1.92, 2.94);
    const lean = garden
      ? ramp(t, 0.26, 1.26) - ramp(t, 3.81, 4.99)
      : ramp(t, 0.4, 1.39) - ramp(t, 1.95, 2.81);
    const joy = ramp(t, 4.62, 4.96) - ramp(t, 5.19, 5.59);
    hero.position
      .copy(home)
      .addScaledVector(new V(-22 * crouch, -52 * crouch, -23 * crouch), scale);
    for (const foot of feet) {
      foot.reach(foot.planted.clone(), crouch > 0 ? 1 : 0);
      foot.wrist.quaternion.copy(inverse(foot.elbow));
    }
    body.position.y = waist + 2.5 * breath * (1 - 0.76 * action);
    body.rotation.set(
      (garden ? 0.16 : 0.76) * lean + 0.18 * look,
      (garden ? -0.24 : -0.25) * lean + 0.37 * look,
      (garden ? 0.12 : 0.44) * lean + 0.045 * greeting - 0.065 * look,
      "ZXY"
    );
    const weight = 1 - Math.max(action, greeting);
    head.rotation.set(
      0.1 * gaze.y * weight + 0.32 * action - (garden ? 0.06 : 0.6) * lean - 0.105 * joy,
      0.22 * gaze.x * weight - (garden ? 0.27 : 0.25) * action + 0.05 * lean + 0.039 * look,
      0.032 * breath - 0.23 * lean + 0.115 * joy + (garden ? -0.14 : 0.14) * greeting
    );
    const blink =
      !reduced && ((action < 0.1 && (clock % 4.67 > 4.49 || clock % 6.81 > 6.68)) || joy > 0.85);
    part("LeftEye").visible = part("RightEye").visible = !blink;
    part("ClosedEyes").visible = blink;
    part("Yawn").visible = greeting > 0.75;
    part("Smile").visible = greeting <= 0.75;
    for (const hand of [left, right]) {
      hand.upper.rotation.set(0.024 * breath, 0, 0.018 * breath);
      hand.elbow.rotation.set(0, 0, 0);
    }
    const free = garden ? right : left;
    const sign = garden ? 1 : -1;
    free.upper.rotation.z = sign * 1.19 * greeting;
    free.elbow.rotation.z = sign * (0.92 + 0.32 * sin(wave * 12)) * greeting;
    free.elbow.rotation.x = -0.52 * greeting;
    if (garden) water(t);
    else {
      gather(t, crouch);
      if (delivered) {
        const grow = ramp(t, 5.03, 5.86);

        previous!.visible = grow > 0;
        previous!.position.copy(origin);
        previous!.position.y -= 57 * (1 - grow);
        previous!.scale.setScalar(grow);
        previous!.quaternion.identity();
      }
      const sway = ramp(t, 0.54, 1.53) - ramp(t, 2.12, 3.07);
      part("EarL").rotation.z = 0.044 * sin(clock * 2.4) + 0.15 * greeting + 0.13 * sway;
      part("EarR").rotation.z = 0.035 * sin(clock * 2.4 - 0.77) - 0.09 * greeting + 0.11 * sway;
      part("EarL").rotation.x = part("EarR").rotation.x =
        0.18 * (sway - lean) + 0.05 * sin(clock * 1.94);
    }
    return garden ? 0 : 1 - ramp(t, 1.66, 2.14) + ramp(t, 5.03, 5.86);
  }
  return { draw };
}
