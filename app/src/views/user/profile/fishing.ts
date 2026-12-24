import * as THREE from "three";
import { pierVisitors } from "./pierVisitors";
import type { GLTF } from "three/addons/loaders/GLTFLoader.js";

// 绿区的上下限是收线力度的百分比，速度越高，鱼挣扎得越快。
const species = [
  { id: "Clownfish", name: "小丑鱼", low: 16, high: 53, speed: 0.49, size: 121 },
  { id: "BlueTang", name: "蓝吊鱼", low: 26, high: 60, speed: 0.53, size: 132 },
  { id: "ButterflyFish", name: "蝴蝶鱼", low: 22, high: 54, speed: 0.57, size: 128 },
  { id: "RedSnapper", name: "红鲷鱼", low: 39, high: 70, speed: 0.62, size: 148 },
  { id: "Crab", name: "小螃蟹", low: 33, high: 61, speed: 0.58, size: 141 },
  { id: "Puffer", name: "河豚", low: 46, high: 75, speed: 0.65, size: 134 },
  { id: "CoralGrouper", name: "东星斑", low: 54, high: 81, speed: 0.68, size: 159 },
  { id: "Tuna", name: "金枪鱼", low: 62, high: 87, speed: 0.72, size: 178 },
  { id: "Swordfish", name: "剑鱼", low: 71, high: 94, speed: 0.76, size: 194 },
];

export const fishingHints = {
  ready: "点水面抛竿",
  sit: "搬个小马扎…",
  leave: "收好鱼竿和马扎…",
  cast: "抛竿中…",
  early: "收早啦，鱼游走了",
  wait: "等浮漂沉下去…",
  bite: "咬钩啦！点浮漂",
  fight: "指针到绿区时收线",
  weak: "力气小了，鱼脱钩了",
  strong: "用力过猛，鱼跑了",
  catch: "钓到了！",
  miss: "溜走啦，再试一次",
};
export type FishingPhase = keyof typeof fishingHints;

const ease = THREE.MathUtils.smoothstep;
const mix = THREE.MathUtils.lerp;
const sin = Math.sin;

// Blender 的坐标以 1280 高的画幅为基准，鱼线从竿尖的铜环连到浮漂。
const guide = new THREE.Vector3(107, 535, 5);
const rodAxis = guide.clone().normalize();

export function setupFishing(
  scene: THREE.Scene,
  background: THREE.Scene,
  camera: THREE.OrthographicCamera,
  catches: GLTF,
  dolphin: GLTF,
  phaseChanged: (phase: FishingPhase, fish: (typeof species)[number], seated: boolean) => void
) {
  const node = (name: string) => scene.getObjectByName(name)!;
  const jacket = node("Jacket");
  const head = node("HairAndFace");
  const shoulder = node("Shoulder");
  const elbow = node("Elbow");
  const wrist = node("Grip");
  const freeArm = node("FreeArm");
  const freeElbow = node("FreeElbow");
  const freeHand = node("FreeHand");
  const smile = node("Smile");
  const mouth = node("Yawn");
  const eyes = [node("LeftEye"), node("RightEye")];
  const closedEyes = node("ClosedEyes");
  const rod = node("Rod");
  const bobber = node("Bobber");
  const waterline = new THREE.Plane(new THREE.Vector3(0, 1, 0), 1000);
  const cork = node("BobberMesh") as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  cork.material = cork.material.clone();
  cork.material.clippingPlanes = [waterline];

  // 每种渔获只保留离水动作。骨骼和蒙皮放进同一个容器，整组跟随钓线。
  const haul = new THREE.Group();
  scene.add(haul);
  const mixer = new THREE.AnimationMixer(haul);
  const models = species.map(({ id }) => {
    const group = new THREE.Group();
    for (const part of [...catches.scene.children]) {
      if (part.name === id + "Pivot" || part.name.startsWith(id + "Skin")) group.add(part);
    }
    group.visible = false;
    haul.add(group);
    return { group, clip: THREE.AnimationClip.findByName(catches.animations, id)! };
  });
  scene.add(new THREE.HemisphereLight(0xfff2e6, 0xffc4a0, 2.15));
  const sunlight = new THREE.DirectionalLight(0xffefdc, 2.3);
  sunlight.position.set(-4, 6, 5);
  scene.add(sunlight);
  let selected = 0;
  let power = 0;
  let hooked = false;
  const target = new THREE.Vector3();
  const tip = new THREE.Vector3();
  const direction = new THREE.Vector3();
  const handRotation = new THREE.Quaternion();
  const ray = new THREE.Raycaster();
  const linePoints = new THREE.BufferAttribute(new Float32Array(25 * 3), 3);
  const thread = new THREE.Line(
    new THREE.BufferGeometry().setAttribute("position", linePoints),
    new THREE.LineBasicMaterial({ color: 0x784235, transparent: true, opacity: 0.68 })
  );
  thread.frustumCulled = false;
  scene.add(thread);
  const ripples = [0, 1].map(() => {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.92, 1, 48),
      new THREE.MeshBasicMaterial({ color: 0xfff9dd, transparent: true, depthWrite: false })
    );
    scene.add(ring);
    return ring;
  });

  const spray = new THREE.Points(
    new THREE.BufferGeometry().setAttribute(
      "position",
      new THREE.BufferAttribute(new Float32Array(9 * 3), 3)
    ),
    new THREE.PointsMaterial({
      color: 0xfff9e5,
      size: 4,
      sizeAttenuation: false,
      transparent: true,
      depthWrite: false,
    })
  );
  spray.frustumCulled = false;
  scene.add(spray);

  const root = node("Fisher");
  const stool = node("Stool");
  const strap = node("Handle");
  // 栈桥略向远处倾斜，阴影贴在木板上，马扎提起时变淡。
  const footprint = new THREE.Mesh(
    new THREE.PlaneGeometry(336, 252),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { strength: { value: 0 } },
      vertexShader: `varying vec2 point;
        void main(){point=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 point;uniform float strength;
        void main(){gl_FragColor=vec4(.052,.018,.027,strength*(1.-smoothstep(.24,1.,length(point))));}`,
    })
  );
  footprint.rotation.x = -Math.atan(1 / 0.26);
  scene.add(footprint);
  const legs = ["Left", "Right"].map((side) => {
    const shade = footprint.clone();
    shade.material = footprint.material.clone();
    scene.add(shade);
    return { hip: node(side + "Hip"), shin: node(side + "Shin"), shade };
  });
  const home = root.position.clone();
  const palm = new THREE.Vector3(-94, -157, 12).normalize();
  const toward = new THREE.Vector3();
  const grip = new THREE.Vector3();
  const relaxed = new THREE.Quaternion();
  const hold = new THREE.Quaternion();
  const shadow = new THREE.Group();
  const shade = new THREE.MeshBasicMaterial({
    color: 0x235456,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  });
  const shadowBody = new THREE.Mesh(new THREE.CircleGeometry(1, 32), shade);
  shadowBody.scale.set(40, 14, 1);
  const fin = new THREE.Mesh(new THREE.CircleGeometry(1, 3), shade);
  fin.position.x = -41;
  fin.scale.set(19, 19, 1);
  shadow.add(shadowBody, fin);
  scene.add(shadow);

  let seated = false;
  const visitors = pierVisitors(scene, camera, dolphin, shadow);
  const preparation = 4.13;
  let idleAge = 0;
  let greeting = 3;
  let dragAngle = 0;
  let inspect = 0;
  function drag(angle: number) {
    dragAngle = angle;
    idleAge = 0;
  }
  let phase: FishingPhase = "ready";
  let age = 0;
  let delay = 0;
  function change(next: FishingPhase) {
    hooked = phase === "fight";
    phase = next;
    age = 0;
    if (next === "catch") {
      const { group, clip } = models[selected];
      group.visible = true;
      mixer.clipAction(clip, group).reset().setEffectiveWeight(0.55).play();
    } else if (next === "ready") {
      mixer.stopAllAction();
      models[selected].group.visible = false;
    }
    phaseChanged(next, species[selected], seated);
  }

  function cast(x = -245 / camera.right, y = -175 / (camera.top - 640)) {
    idleAge = 0;
    ray.setFromCamera(new THREE.Vector2(x, y), camera);
    const hit = ray.intersectObjects([root, stool, node("Pier"), background])[0];
    if (!hit) return;
    if (hit.object.name === "SeaMesh") visitors.ripple(hit.point.x, hit.point.y);
    if (phase !== "ready") return;
    if (hit.object.name !== "SeaMesh") {
      if (root.getObjectById(hit.object.id)) greeting = 0;
      return;
    }
    // 小船前方是深水区。避开船桨、岸边、栈桥木桩和人物的投影。
    target.set(
      THREE.MathUtils.clamp(hit.point.x, -Math.min(327, camera.right - 89), -165),
      THREE.MathUtils.clamp(hit.point.y, 441, 492),
      -230
    );
    selected = Math.floor(Math.random() * species.length);
    power = 0;
    const nibbles = 1 + Math.floor(Math.random() * 3);
    delay = 1.5 + nibbles * 1.03;
    change(seated ? "cast" : "sit");
  }
  function reel() {
    if (phase === "bite") change("fight");
    else if (phase === "wait") change("early");
    else if (phase === "fight") {
      const { low, high } = species[selected];
      change(power < low ? "weak" : power > high ? "strong" : "catch");
    }
  }
  // 中途结束时从当前姿势收线。已经坐好的角色沿落座路径起身，搬凳途中则从当前进度返回。
  let returnFrom = 0;
  let reelTime = 0;
  const floatStart = new THREE.Vector3();
  const rodStart = new THREE.Quaternion();
  const armStart = new THREE.Vector3();
  const catchStart = new THREE.Vector3();
  function leave() {
    if (phase === "leave" || (!seated && phase === "ready")) return;
    returnFrom = phase === "sit" ? age : preparation;
    reelTime = phase === "sit" || phase === "ready" ? 0 : 0.64;
    floatStart.copy(bobber.position);
    rodStart.copy(rod.quaternion);
    armStart.set(shoulder.rotation.z, elbow.rotation.z, wrist.rotation.z);
    catchStart.copy(haul.scale);
    dragAngle = 0;
    greeting = 3;
    power = 0;
    change("leave");
  }

  function advance(dt: number, reduced: boolean) {
    age += dt;
    if (phase === "leave") {
      if (reduced || age >= reelTime + returnFrom / 1.46) {
        seated = false;
        change("ready");
      }
    } else if (phase === "sit" && (reduced || age >= preparation)) {
      seated = true;
      change("cast");
    } else if (phase === "cast" && age >= (reduced ? 0.22 : 1.18)) change("wait");
    else if (phase === "wait" && age >= delay) change("bite");
    else if (phase === "bite" && age >= (reduced ? 6 : 3.6)) change("miss");
    else if (phase === "fight") {
      const speed = species[selected].speed * (reduced ? 0.63 : 1);
      power = Math.round(100 * (1 - Math.abs(((age * speed) % 2) - 1)));
      if (age >= (reduced ? 14 : 9)) change("miss");
    } else if (
      (phase === "catch" && age >= 3.5) ||
      (["miss", "early", "strong", "weak"].includes(phase) && age >= 1.7)
    )
      change("ready");
  }

  function draw(dt: number, t: number, reduced: boolean) {
    advance(dt, reduced);
    visitors.draw(dt, reduced);
    const resting = phase === "ready";
    greeting += dt;
    idleAge = resting && greeting > 2.4 && !reduced ? (idleAge + dt) % 24 : 0;
    inspect = reduced ? dragAngle : THREE.MathUtils.damp(inspect, resting ? dragAngle : 0, 13, dt);
    const release = resting ? 1 : 1 - ease(age, 0, 0.32);
    const hello = release * ease(greeting, 0, 0.37) * (1 - ease(greeting, 1.53, 2.25));
    const nod = release * sin(Math.PI * ease(greeting, 0.04, 0.77));
    const yawn = ease(idleAge, 15, 15.85) * (1 - ease(idleAge, 17.05, 17.92));
    const stretchBody = ease(idleAge, 16.7, 18.3) * (1 - ease(idleAge, 19.05, 20.42));
    const leaving = phase === "leave";
    const retrieve = leaving && reelTime > 0 ? 1 - ease(age, 0, reelTime) : 0;
    const casting = phase === "cast";
    const waiting = phase === "wait";
    const caught = phase === "catch";
    const fighting = phase === "fight";
    const lifting = caught || ["miss", "early", "strong", "weak"].includes(phase);
    const biting = phase === "bite";
    const fish = species[selected];
    const struggle = fighting && !reduced ? sin(age * (5 + fish.speed * 6)) : 0;
    const waterX = Math.max(target.x, -camera.right + 89) + struggle * 12;
    const a = reduced && casting ? 1.18 : age;
    // 先迈步转向马扎，再俯身提起，侧移放在身后，最后屈膝落座。
    const prep = leaving
      ? returnFrom - Math.max(0, age - reelTime) * 1.46
      : phase === "sit"
        ? age
        : seated
          ? preparation
          : 0;
    const turn = ease(prep, 0, 0.82);
    const bend = ease(prep, 0.57, 1.12) * (1 - ease(prep, 2.23, 2.79));
    const carry = ease(prep, 1.18, 2.35);
    const pivot = ease(prep, 2.22, 3.25);
    const walk = ease(prep, 2.44, 3.29);
    const sit = ease(prep, 3.23, 4.03);
    const balance = ease(prep, 3.09, 3.57) * (1 - ease(prep, 3.69, 4.12));
    const settle = sin(Math.PI * ease(prep, 3.82, 4.13));
    const footstep = sin(turn * Math.PI) + sin(pivot * Math.PI);
    const liftSeat = sin(carry * Math.PI);
    const yaw = -0.94 * turn - (Math.PI - 0.94) * pivot + inspect * (seated ? 0.43 : 1);
    const still = reduced ? 0 : 1;
    const wind = casting ? ease(a, 0, 0.32) * (1 - ease(a, 0.32, 0.62)) * still : 0;
    const reach = casting ? ease(a, 0.32, 0.8) : waiting || biting || fighting || lifting ? 1 : 0;
    const lift = lifting ? ease(a, 0.02, 0.57) : 0;
    const reset = caught ? ease(a, 2.35, 3.5) : lifting ? ease(a, 0.72, 1.7) : 0;
    const pull = fighting
      ? ease(a, 0, 0.26) * (0.34 + 0.07 * struggle)
      : mix(hooked ? 0.34 : 0, 1, lift) * (1 - reset);
    const stretch = reach * (1 - pull) * (1 - reset);
    const tug = biting ? sin(a * 12) * 0.047 * still : 0.037 * struggle;

    // 先拎起凳子拉到身后，放下提手再屈膝。小腿反向旋转，鞋底保持水平。
    const scale = 1 - 0.13 * walk;
    stool.position.set(mix(-251, 92, carry), 200 + 55 * liftSeat, 72 - 65 * liftSeat);
    footprint.position.set(stool.position.x, 210, 72);
    footprint.material.uniforms.strength.value = (0.36 + 0.19 * sit) * (1 - 0.67 * liftSeat);
    stool.rotation.z = -0.075 * liftSeat;
    stool.scale.setScalar(0.87);
    strap.rotation.x = -1.55 * (1 - ease(prep, 0.61, 1.07) + ease(prep, 2.34, 2.67));
    root.scale.setScalar(scale);
    // 绕到凳前站稳。屈膝时髋关节向后下方移动，胸口先前倾再回正。
    const roundSeat = ease(prep, 2.22, 2.96);
    const stepCycle = 2 * turn + 3 * carry + 3 * walk;
    const stride = sin(Math.PI * stepCycle);
    root.position.set(
      home.x - 52 * bend + 238 * carry - 146 * walk + 6 * stride,
      home.y + 42 * roundSeat - 73 * sit - 8 * bend + 7 * Math.abs(stride) - 4 * settle,
      176 + 28 * liftSeat - 245 * roundSeat + 151 * sit
    );
    root.rotation.y = yaw;
    legs.forEach(({ hip, shin, shade }, i) => {
      const side = i === 0 ? -1 : 1;
      const step = Math.max(0, side * stride);
      const knee = 1.48 * sit;
      hip.rotation.x = -knee - 0.34 * step;
      hip.rotation.z = side * (0.2 * sit + 0.09 * step);
      shin.rotation.x = knee + 0.62 * step;
      shin.rotation.z = -hip.rotation.z;
      hip.position.y = 204 + 17 * step;
      // 脚掌保持固定长度，远侧的脚随木板坡度略微抬高，避免侧面两鞋重叠。
      const depth = -side * 53 * sin(yaw) * (1 - sit);
      shin.position.y = -69 - 15 * sit - 0.22 * depth;
      shin.rotation.y = side * 0.075 * (1 - sit);
      shade.position.set(
        root.position.x + scale * (side * 56 * Math.cos(yaw) + 20 * sin(yaw)),
        home.y + 42 * roundSeat - 0.22 * depth,
        root.position.z + depth + 26
      );
      shade.scale.set(0.47 * scale, 0.55 * scale, 1);
      shade.material.uniforms.strength.value = (0.62 - 0.42 * step) * (1 - sit);
    });
    jacket.rotation.z = 0.14 * bend + 0.038 * footstep - 0.045 * hello + 0.045 * stretchBody;
    jacket.rotation.x =
      0.28 * bend +
      0.31 * balance +
      0.055 * sit +
      0.054 * stretch -
      0.21 * pull -
      0.13 * wind +
      tug +
      0.057 * nod -
      0.105 * stretchBody -
      0.05 * yawn;
    jacket.position.y += (5 * pull - 3 * stretch + 9 * stretchBody + 4 * yawn - 3 * settle) * still;
    // 提手顶点转到肩关节的局部坐标，按握住和松开的时机混合姿势。
    const grasp = ease(prep, 0.62, 1.08) * (1 - ease(prep, 2.34, 2.65));
    toward.set(-36 - 55 * balance, -169 + 50 * pull, 75 + 53 * pull).normalize();
    relaxed.setFromUnitVectors(palm, toward);
    freeArm.quaternion.identity().slerp(relaxed, sit);
    freeArm.scale.setScalar(1);
    if (grasp > 0) {
      grip.set(0, 132, 0);
      strap.localToWorld(grip);
      jacket.worldToLocal(grip);
      grip.sub(freeArm.position);
      freeArm.scale.setScalar(
        mix(1, THREE.MathUtils.clamp(grip.length() / 183, 0.86, 1.18), grasp)
      );
      hold.setFromUnitVectors(palm, grip.normalize());
      freeArm.quaternion.slerp(hold, grasp);
    }
    // 挥手时肩、肘、腕依次启动。疲倦时先眯眼、张嘴，再抬起空着的手伸展。
    const wave = reduced ? 0 : hello;
    const flick = sin(10 * greeting) * wave;
    freeArm.rotateZ(-1.05 * wave - 1.53 * stretchBody);
    freeArm.rotateX(-0.36 * wave - 0.25 * stretchBody);
    freeElbow.rotation.set(
      -0.19 * wave,
      -0.22 * wave,
      -1.13 * wave + 0.31 * flick - 0.94 * stretchBody
    );
    freeHand.rotation.z =
      -0.14 * wave + 0.21 * sin(10 * greeting - 0.61) * wave - 0.16 * stretchBody;
    head.rotation.y = mix(head.rotation.y, -0.08 * bend - 0.33 * footstep + 0.14 * liftSeat, turn);
    head.rotation.x =
      mix(head.rotation.x, 0, pivot) +
      0.29 * bend +
      0.067 * sit +
      0.064 * stretch -
      0.18 * pull +
      0.18 * nod -
      0.19 * yawn -
      0.11 * stretchBody;
    head.rotation.z = head.rotation.z * (1 - 0.93 * pivot) + 0.085 * hello + 0.09 * yawn;
    // 闭眼时切到贴合脸颊的弧形眼睑，避免侧面压缩瞳孔后出现断线。
    const blink = Math.min(Math.abs((t % 7.8) - 2.1), Math.abs((t % 7.8) - 6.6));
    const openness = ease(blink, 0.035, 0.16) * (1 - yawn) * (1 - 0.24 * hello);
    closedEyes.visible = openness < 0.36;
    for (const eye of eyes) {
      eye.visible = !closedEyes.visible;
      eye.scale.y = openness;
    }
    smile.scale.set(1 + 0.12 * hello, 1 + 0.17 * hello, 1);
    smile.visible = yawn < 0.16;
    mouth.visible = !smile.visible;
    mouth.scale.set(0.67 + 0.33 * yawn, yawn, 1);
    // 肩先动，肘腕随后发力。休息和起竿时竿尖上扬，等待时竿身指向落点。

    const swing = 0.56 * wind + 0.72 * pull;
    shoulder.rotation.y = -0.18 * turn - 0.48 * pivot;
    shoulder.rotation.z =
      0.26 * sit + 0.42 * swing + 0.14 * stretch + 0.14 * balance + 0.18 * stretchBody;
    elbow.rotation.z = 0.08 * sit + 0.66 * swing - 0.18 * stretch + tug;
    wrist.rotation.z = 0.21 * wind - 0.14 * stretch + 0.17 * pull;
    if (retrieve > 0) {
      shoulder.rotation.z = mix(shoulder.rotation.z, armStart.x, retrieve);
      elbow.rotation.z = mix(elbow.rotation.z, armStart.y, retrieve);
      wrist.rotation.z = mix(wrist.rotation.z, armStart.z, retrieve);
    }
    const aim = (casting ? ease(a, 0.39, 0.86) : reach) * (1 - pull) * (1 - reset);
    const idle = still * sin(t * 1.75 - 0.32);

    const rodSide = -pivot;
    const hand = wrist.getWorldPosition(tip);
    const maxOut = Math.max(52, camera.right - 32 - Math.abs(hand.x));
    const out = Math.min(maxOut * 0.85, Math.abs(waterX - hand.x) * 0.55 + 26);
    direction.set(
      mix(107 - 9 * idle + 112 * turn, -mix(163 - 44 * wind + 20 * pull, out, aim), pivot),
      mix(535, 109 + 175 * tug, aim),
      mix(5 + 268 * turn, 58 + 224 * wind - 485 * aim, sit)
    );
    wrist.getWorldQuaternion(handRotation);
    direction.normalize().applyQuaternion(handRotation.invert());
    rod.quaternion.setFromUnitVectors(rodAxis, direction);
    if (retrieve > 0) rod.quaternion.slerp(rodStart, retrieve);
    rod.updateWorldMatrix(true, false);
    tip.copy(guide).applyMatrix4(rod.matrixWorld);

    const flight = casting ? ease(a, 0.38, 1.18) : reach;
    const arc = 4 * flight * (1 - flight);
    const action = flight * (1 - reset);
    const leap = lifting ? ease(a, 0.15, 0.89) : 0;
    const float = bobber.position;
    const nibbleTime = waiting && age > 1.5 ? (age - 1.5) % 1.03 : 1;
    const nibble = sin(Math.PI * ease(nibbleTime, 0, 0.32));
    const dip = biting ? 24 + 6 * still * sin(a * 13) : fighting ? 12 + 8 * struggle : 13 * nibble;
    const sway = still * 14 * sin(t * 1.75 - 1.25);
    const hangingX = tip.x - 5 + sway + rodSide * wind * 71;
    const hangingY = tip.y - mix(452, 344, turn) * scale;
    const catchX = mix(waterX, -211 + still * 11 * sin(a * 5), leap);
    float.set(
      mix(hangingX, catchX, action),
      mix(
        hangingY,
        mix(target.y + 7 + 3 * sin(t * 2.7) - dip, 805 + still * 16 * sin(a * 4), leap),
        action
      ) +
        195 * arc,
      mix(tip.z, mix(target.z, 135, leap), action)
    );
    if (retrieve > 0) {
      float.lerp(floatStart, retrieve);
      float.y += 63 * sin(Math.PI * retrieve);
    }
    bobber.rotation.z = -0.06 * idle + tug * 4 + 0.15 * nibble;
    bobber.scale.setScalar(1 + 0.3 * action);
    // 用水平裁切面表现入水深度，保留浮漂真实体积，点击热区始终贴着水面。
    waterline.constant = action > 0.95 && leap < 0.15 ? -target.y : 1000;
    // 鱼影从落点外侧游来，试探时轻啄，咬钩时才压漂。
    shadow.visible = waiting || biting || fighting || (lifting && !caught && age < 0.57);
    const approach = waiting ? ease(age, 0.05, 1.46) : 1;
    const flee = lifting ? ease(age, 0, 0.57) : 0;
    const swim = fish.size * 0.3 + (1 - approach) * 145 + flee * 172 - 14 * nibble;
    const swimSide = Math.abs(waterX) + fish.size * 0.74 < camera.right ? -1 : 1;
    shadow.position.set(waterX + swimSide * swim, target.y + 5 + 5 * sin(6 * t), -465);
    shadow.scale.set((-swimSide * fish.size) / 140, fish.size / 140, 1);
    shadow.rotation.z = still * 0.085 * sin(6 * t);
    fin.rotation.z = still * 0.46 * sin(t * 12);
    shade.opacity = 0.45 * (1 - flee) * ease(approach, 0, 0.5);
    if (leaving && haul.visible) {
      haul.scale.copy(catchStart).multiplyScalar(1 - ease(age, 0, 0.25));
      haul.visible = age < 0.25;
    } else if (caught && leap > 0 && reset < 0.58) {
      haul.visible = true;
      haul.position.copy(float);
      haul.position.y -= 30;
      haul.scale.setScalar(fish.size * ease(leap, 0, 0.33) * (1 - ease(reset, 0, 0.58)));
      haul.rotation.set(0, fish.id === "Crab" ? 0 : -1.18, 0.18 * still * sin(a * 6), "ZXY");
      mixer.update(dt * still);
    } else haul.visible = false;
    // 抛线时略有松弛，咬钩与扬竿瞬间绷紧。
    for (let i = 0; i < linePoints.count; i++) {
      const u = i / (linePoints.count - 1);
      const sag = 4 * u * (1 - u) * (arc * 70 + (biting || fighting || lifting ? 0 : 18 * action));
      linePoints.setXYZ(
        i,
        mix(tip.x, float.x, u),
        mix(tip.y, float.y, u) - sag,
        mix(tip.z, float.z, u)
      );
    }
    linePoints.needsUpdate = true;
    const splash = (age - (lifting ? 0.14 : 0)) / 0.53;
    spray.visible =
      !reduced && (lifting || phase === "wait" || biting) && splash >= 0 && splash < 1;
    if (spray.visible) {
      const drops = spray.geometry.attributes.position;
      for (let i = 0; i < drops.count; i++) {
        const angle = i * 2.4;
        drops.setXYZ(
          i,
          waterX + Math.cos(angle) * (18 + 59 * splash),
          target.y + 4 * splash * (1 - splash) * (41 + 24 * sin(angle)) + 12 * sin(angle),
          target.z + 6
        );
      }
      drops.needsUpdate = true;
      spray.material.opacity = 1 - splash;
    }
    ripples.forEach((ring, i) => {
      ring.visible = waiting || fighting || biting || (lifting && age < 0.7);
      if (!ring.visible) return;
      ring.position.copy(target);
      ring.position.x = waterX;
      ring.position.z += 1;
      const cycle = (reduced ? 0.25 : age * (biting ? 1.65 : lifting ? 1.4 : 0.73) + i * 0.5) % 1;
      const width = 19 + (biting ? 85 : 40) * cycle + nibble * 12;
      ring.scale.set(width, width * 0.29, 1);
      ring.material.opacity = (1 - cycle) * 0.92;
    });
    return { x: float.x, y: Math.max(target.y, float.y), power };
  }

  function dispose() {
    visitors.dispose();
    footprint.material.dispose();
    for (const { shade } of legs) shade.material.dispose();
    mixer.stopAllAction();
    for (const { group } of models) mixer.uncacheRoot(group);
    haul.traverse((part) => {
      if (part instanceof THREE.SkinnedMesh) part.skeleton.dispose();
      if (part instanceof THREE.Mesh) part.material.dispose();
    });
    cork.material.dispose();
    shade.dispose();
    spray.geometry.dispose();
    spray.material.dispose();
    thread.geometry.dispose();
    thread.material.dispose();
    for (const ring of ripples) ring.material.dispose();
  }
  return { cast, reel, draw, dispose, drag, leave };
}
