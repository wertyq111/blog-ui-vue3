import * as THREE from "three";
import { Spring } from "@/views/home/components/island-tour/vendor/paper-motion.js";
import type { HingeHandle } from "@/views/home/components/island-tour/vendor/typed";
import {
  createFluffyPlushMesh,
  makePlushCapsuleGeo,
  makePlushDomeGeo,
  makePlushPillowBoxGeo,
  makeSculptedLeafMesh,
} from "./plush";
import type { CharId, LoginInteractionState } from "./types";

export interface CharactersController {
  root: THREE.Group;
  hinges: HingeHandle[];
  pickables: THREE.Object3D[];
  setState(state: LoginInteractionState): void;
  setPointer(nx: number, ny: number): void;
  poke(id: CharId): string;
  replayPop(): void;
  triggerTypingTick(): void;
  triggerError(): void;
  triggerCelebrate(): void;
  update(dt: number, elapsed: number): void;
  getSpeechAnchor(id: CharId, out: THREE.Vector3): THREE.Vector3;
}

const CHAR_LINES: Record<CharId, string[]> = {
  purple: [
    "毛茸茸的叶子帽子今天也很暖和！",
    "密码不对我可不会偷看哦~",
    "欢迎回到博客小岛，来摸摸头！",
  ],
  black: ["喵？猫耳朵抖起来啦！", "发带系好，竖起毛绒耳朵监听中~", "暗中观察登岛通行证中..."],
  orange: ["软绵绵的我也是小岛迎宾团子！", "点我圆肚子会弹跳抖毛哦~", "晒着太阳蓬松了一圈！"],
  yellow: ["输入完账号密码记得填验证码！", "头顶粉色毛绒圈转圈圈~", "哔哔——毛绒安检员准备就绪！"],
};

function tagChar(obj: THREE.Object3D, id: CharId) {
  obj.userData.pickKind = "char";
  obj.userData.charId = id;
  obj.traverse((child) => {
    child.userData.pickKind = "char";
    child.userData.charId = id;
  });
}

interface SpringLike {
  x: number;
  v: number;
  target: number;
  step(dt: number): number;
}

interface CharActor {
  id: CharId;
  anchorGroup: THREE.Group;
  motionPivot: THREE.Group;
  wobbleUniform: { value: number };
  headHeight: number;
  popDelay: number;
  popWait: number;
  popSpring: SpringLike;
  yawSpring: SpringLike;
  leanSpring: SpringLike;
  hopSpring: SpringLike;
  stretchSpring: SpringLike;
  headShakeSpring: SpringLike;
  pokeCount: number;
  nextBlinkAt: number;
  blinkEndAt: number;
  updateDetail(dt: number, elapsed: number, lookX: number, lookY: number): void;
}

export function buildLoginCharacters(
  parent: THREE.Group,
  hinges: HingeHandle[],
  pickables: THREE.Object3D[],
  mobile: boolean
): CharactersController {
  const root = new THREE.Group();
  root.name = "login-characters";
  parent.add(root);

  const bodyShells = mobile ? 14 : 24;
  const subShells = mobile ? 6 : 10;

  const scleraMat = new THREE.MeshPhongMaterial({
    color: "#fffef8",
    shininess: 35,
    specular: "#ffffff",
  });
  const pupilMat = new THREE.MeshPhongMaterial({
    color: "#1a1d24",
    shininess: 110,
    specular: "#ffffff",
  });
  const sparkleMat = new THREE.MeshBasicMaterial({ color: "#ffffff" });

  const blushPinkMat = new THREE.MeshLambertMaterial({ color: "#ff88a6" });
  const blushOrangeMat = new THREE.MeshLambertMaterial({ color: "#eb6b7f" });
  const mouthMat = new THREE.MeshLambertMaterial({ color: "#58432b" });

  const purpleLidMat = new THREE.MeshLambertMaterial({ color: "#9c60db" });
  const blackLidMat = new THREE.MeshLambertMaterial({ color: "#2b2e3a" });
  const orangeLidMat = new THREE.MeshLambertMaterial({ color: "#e88a55" });
  const yellowLidMat = new THREE.MeshLambertMaterial({ color: "#f5c852" });

  const tealBandMat = new THREE.MeshPhongMaterial({
    color: "#19c8b9",
    shininess: 24,
    specular: "#a5fff6",
  });
  const tealRimMat = new THREE.MeshLambertMaterial({ color: "#11998d" });
  const bobblePinkMat = new THREE.MeshLambertMaterial({ color: "#ff9ab0" });
  const earInnerMat = new THREE.MeshLambertMaterial({ color: "#685866" });

  let state: LoginInteractionState = {
    mode: "idle",
    typingProgress: 0,
    capsLock: false,
  };
  let pointerX = 0;
  let pointerY = 0;
  let lookAtEachOtherUntil = 0;
  let errorUntil = 0;
  let celebrateUntil = 0;
  let isPurplePeeking = false;
  let nextPeekAt = 1.6;
  let peekEndAt = 0;
  let clockNow = 0;

  const actors: Record<CharId, CharActor> = {} as Record<CharId, CharActor>;

  const createSculptedEye = (radius: number, pupilR: number, lidMat: THREE.Material) => {
    const eyeGroup = new THREE.Group();
    const sclera = new THREE.Mesh(new THREE.SphereGeometry(radius, 22, 18), scleraMat);
    sclera.scale.set(1, 1, 0.72);
    sclera.castShadow = true;
    eyeGroup.add(sclera);

    const pupilPivot = new THREE.Group();
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(pupilR, 18, 16), pupilMat);
    pupil.scale.set(1, 1, 0.65);
    pupil.position.z = radius * 0.64;

    const sparkleMain = new THREE.Mesh(new THREE.SphereGeometry(pupilR * 0.34, 10, 10), sparkleMat);
    sparkleMain.position.set(pupilR * 0.36, pupilR * 0.38, radius * 0.64 + pupilR * 0.56);
    const sparkleSub = new THREE.Mesh(new THREE.SphereGeometry(pupilR * 0.17, 8, 8), sparkleMat);
    sparkleSub.position.set(-pupilR * 0.3, -pupilR * 0.32, radius * 0.64 + pupilR * 0.54);

    pupilPivot.add(pupil, sparkleMain, sparkleSub);
    eyeGroup.add(pupilPivot);

    const lidGeo = new THREE.SphereGeometry(
      radius * 1.07,
      20,
      14,
      0,
      Math.PI * 2,
      0,
      Math.PI * 0.56
    );
    const lid = new THREE.Mesh(lidGeo, lidMat);
    lid.scale.set(1, 1, 0.76);
    lid.rotation.x = -Math.PI * 0.52;
    lid.visible = false;
    eyeGroup.add(lid);

    return { eyeGroup, pupilPivot, lid };
  };

  const createBeadEye = (radius: number, lidMat: THREE.Material) => {
    const eyeGroup = new THREE.Group();
    const bead = new THREE.Mesh(new THREE.SphereGeometry(radius, 20, 16), pupilMat);
    bead.scale.set(1, 1, 0.85);
    bead.castShadow = true;

    const sparkleMain = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.33, 10, 10), sparkleMat);
    sparkleMain.position.set(radius * 0.34, radius * 0.38, radius * 0.76);
    const sparkleSub = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.16, 8, 8), sparkleMat);
    sparkleSub.position.set(-radius * 0.28, -radius * 0.3, radius * 0.74);

    const lid = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.15, 16, 12), lidMat);
    lid.scale.set(1.15, 0.32, 0.9);
    lid.position.z = radius * 0.18;
    lid.visible = false;

    eyeGroup.add(bead, sparkleMain, sparkleSub, lid);
    return { eyeGroup, lid };
  };

  const createPlushCatEar = (
    baseColor: string,
    rootColor: string,
    tipColor: string,
    rimColor: string,
    renderOrderBase: number
  ) => {
    const g = new THREE.Group();
    const earGeo = new THREE.ConeGeometry(0.28, 0.52, 16, 4);
    earGeo.scale(1.0, 1.0, 0.62);
    earGeo.translate(0, 0.22, 0);
    earGeo.computeVertexNormals();

    const fluffyEar = createFluffyPlushMesh(earGeo, {
      baseColor,
      rootColor,
      tipColor,
      rimColor,
      shells: subShells,
      furLength: 0.065,
      density: 46,
      droop: 0.01,
      renderOrderBase,
    });
    g.add(fluffyEar.group);

    const innerGeo = new THREE.ConeGeometry(0.14, 0.3, 12);
    innerGeo.scale(1.0, 1.0, 0.45);
    innerGeo.translate(0, 0.16, 0.12);
    const inner = new THREE.Mesh(innerGeo, earInnerMat);
    g.add(inner);

    return g;
  };

  const mountActor = (
    id: CharId,
    at: [number, number, number],
    yaw: number,
    popDelay: number,
    motionPivot: THREE.Group,
    wobbleUniform: { value: number },
    headHeight: number,
    updateDetail: CharActor["updateDetail"]
  ) => {
    const anchorGroup = new THREE.Group();
    anchorGroup.position.set(...at);
    anchorGroup.rotation.y = yaw;
    anchorGroup.add(motionPivot);
    root.add(anchorGroup);

    tagChar(anchorGroup, id);
    pickables.push(anchorGroup);

    actors[id] = {
      id,
      anchorGroup,
      motionPivot,
      wobbleUniform,
      headHeight,
      popDelay,
      popWait: 0,
      popSpring: new Spring({ value: 1, hz: 3.1, zeta: 0.46 }),
      yawSpring: new Spring({ value: 0, hz: 2.8, zeta: 0.62 }),
      leanSpring: new Spring({ value: 0, hz: 2.6, zeta: 0.58 }),
      hopSpring: new Spring({ value: 0, hz: 3.4, zeta: 0.44 }),
      stretchSpring: new Spring({ value: 1, hz: 3.1, zeta: 0.54 }),
      headShakeSpring: new Spring({ value: 0, hz: 5.5, zeta: 0.34 }),
      pokeCount: 0,
      nextBlinkAt: 1.4 + Math.random() * 3.4,
      blinkEndAt: 0,
      updateDetail,
    };
  };

  // =========================================================================
  // 1. Purple — 紫色高个毛绒叶帽怪
  // =========================================================================
  {
    const motionPivot = new THREE.Group();
    const bodyGeo = makePlushCapsuleGeo(0.92, 3.42, 0.08, 0.85);
    const plush = createFluffyPlushMesh(bodyGeo, {
      baseColor: "#b788f5",
      rootColor: "#8c61cc",
      tipColor: "#e6daff",
      rimColor: "#f8f4ff",
      shells: bodyShells,
      furLength: 0.14,
      density: 46,
      droop: 0.022,
      faceClear: [0, 2.48, 0.68, 0.5],
      faceClearZ: 0.35,
      renderOrderBase: 10,
    });
    motionPivot.add(plush.group);

    const nubGeo = new THREE.SphereGeometry(0.22, 14, 12);
    nubGeo.scale(1.1, 0.85, 0.85);
    const nubL = createFluffyPlushMesh(nubGeo, {
      baseColor: "#b788f5",
      rootColor: "#8c61cc",
      tipColor: "#e6daff",
      rimColor: "#f8f4ff",
      shells: subShells,
      furLength: 0.075,
      density: 44,
      renderOrderBase: 10,
    });
    nubL.group.position.set(-0.92, 1.52, 0.14);
    const nubR = createFluffyPlushMesh(nubGeo, {
      baseColor: "#b788f5",
      rootColor: "#8c61cc",
      tipColor: "#e6daff",
      rimColor: "#f8f4ff",
      shells: subShells,
      furLength: 0.075,
      density: 44,
      renderOrderBase: 10,
    });
    nubR.group.position.set(0.92, 1.52, 0.14);
    motionPivot.add(nubL.group, nubR.group);

    const leafPivot = new THREE.Group();
    leafPivot.position.set(0.14, 3.4, 0.08);
    const leafMesh = makeSculptedLeafMesh(1.08, "#7fd078", "#4e8e48");
    leafMesh.rotation.z = -0.22;
    leafPivot.add(leafMesh);
    motionPivot.add(leafPivot);

    const eyeL = createSculptedEye(0.23, 0.102, purpleLidMat);
    const eyeR = createSculptedEye(0.23, 0.102, purpleLidMat);
    eyeL.eyeGroup.position.set(-0.34, 2.58, 0.75);
    eyeR.eyeGroup.position.set(0.34, 2.58, 0.75);
    eyeL.eyeGroup.rotation.y = -0.18;
    eyeR.eyeGroup.rotation.y = 0.18;

    const blushGeo = new THREE.SphereGeometry(0.14, 14, 10);
    blushGeo.scale(1.2, 0.65, 0.4);
    const blushL = new THREE.Mesh(blushGeo, blushPinkMat);
    const blushR = new THREE.Mesh(blushGeo, blushPinkMat);
    blushL.position.set(-0.56, 2.18, 0.69);
    blushR.position.set(0.56, 2.18, 0.69);
    blushL.rotation.y = -0.35;
    blushR.rotation.y = 0.35;

    motionPivot.add(eyeL.eyeGroup, eyeR.eyeGroup, blushL, blushR);

    mountActor(
      "purple",
      [-0.95, 0, -0.45],
      0.08,
      0.2,
      motionPivot,
      plush.wobbleUniform,
      4.15,
      (dt, elapsed, lookX, lookY) => {
        const actor = actors.purple;
        const blinking = elapsed < actor.blinkEndAt;
        eyeL.lid.visible = eyeR.lid.visible = blinking;
        eyeL.lid.rotation.x = eyeR.lid.rotation.x = blinking ? 0.08 : -Math.PI * 0.52;

        let yawLook = lookX * 0.38;
        let pitchLook = -lookY * 0.24;

        if (state.mode === "passwordHidden") {
          yawLook = -0.46;
          pitchLook = -0.1;
        } else if (state.mode === "passwordVisible") {
          if (isPurplePeeking) {
            yawLook = 0.45;
            pitchLook = 0.06;
          } else {
            yawLook = -0.52;
            pitchLook = -0.12;
          }
        } else if (elapsed < lookAtEachOtherUntil) {
          yawLook = 0.42;
          pitchLook = 0.14;
        } else if (state.mode === "captcha") {
          yawLook = 0.46;
          pitchLook = -0.04;
        }

        const ease = Math.min(1, dt * 14);
        eyeL.pupilPivot.rotation.y += (yawLook - eyeL.pupilPivot.rotation.y) * ease;
        eyeR.pupilPivot.rotation.y += (yawLook - eyeR.pupilPivot.rotation.y) * ease;
        eyeL.pupilPivot.rotation.x += (pitchLook - eyeL.pupilPivot.rotation.x) * ease;
        eyeR.pupilPivot.rotation.x += (pitchLook - eyeR.pupilPivot.rotation.x) * ease;

        leafPivot.rotation.z = Math.sin(elapsed * 2.3) * 0.05 + actor.hopSpring.v * 0.04;
        nubL.group.rotation.z = -0.25 + Math.sin(elapsed * 3.0) * 0.12 + actor.hopSpring.v * 0.1;
        nubR.group.rotation.z = 0.25 - Math.sin(elapsed * 3.0) * 0.12 - actor.hopSpring.v * 0.1;
      }
    );
  }

  // =========================================================================
  // 2. Black — 黑色毛绒猫耳发带怪
  // =========================================================================
  {
    const motionPivot = new THREE.Group();
    const bodyGeo = makePlushPillowBoxGeo(1.38, 2.66, 1.06, 0.26);
    const plush = createFluffyPlushMesh(bodyGeo, {
      baseColor: "#383d4e",
      rootColor: "#222633",
      tipColor: "#727c99",
      rimColor: "#c4cef0",
      shells: bodyShells,
      furLength: 0.13,
      density: 50,
      droop: 0.018,
      faceClear: [0, 1.94, 0.56, 0.34],
      faceClearZ: 0.25,
      renderOrderBase: 40,
    });
    motionPivot.add(plush.group);

    const leftEarPivot = new THREE.Group();
    leftEarPivot.position.set(-0.42, 2.54, 0.04);
    leftEarPivot.rotation.z = 0.16;
    leftEarPivot.add(createPlushCatEar("#383d4e", "#222633", "#727c99", "#c4cef0", 40));

    const rightEarPivot = new THREE.Group();
    rightEarPivot.position.set(0.42, 2.54, 0.04);
    rightEarPivot.rotation.z = -0.16;
    rightEarPivot.add(createPlushCatEar("#383d4e", "#222633", "#727c99", "#c4cef0", 40));
    motionPivot.add(leftEarPivot, rightEarPivot);

    const bandGroup = new THREE.Group();
    bandGroup.position.set(0, 2.34, 0);
    const bandGeo = makePlushPillowBoxGeo(1.56, 0.25, 1.22, 0.1);
    bandGeo.translate(0, -0.12, 0);
    const bandMesh = new THREE.Mesh(bandGeo, tealBandMat);
    bandMesh.castShadow = true;
    const bandTrim = new THREE.Mesh(makePlushPillowBoxGeo(1.58, 0.07, 1.24, 0.03), tealRimMat);
    bandTrim.position.y = -0.13;
    bandGroup.add(bandMesh, bandTrim);
    motionPivot.add(bandGroup);

    const eyeL = createSculptedEye(0.195, 0.086, blackLidMat);
    const eyeR = createSculptedEye(0.195, 0.086, blackLidMat);
    eyeL.eyeGroup.position.set(-0.26, 1.96, 0.59);
    eyeR.eyeGroup.position.set(0.26, 1.96, 0.59);
    eyeL.eyeGroup.rotation.y = -0.08;
    eyeR.eyeGroup.rotation.y = 0.08;
    motionPivot.add(eyeL.eyeGroup, eyeR.eyeGroup);

    mountActor(
      "black",
      [0.34, 0, 0.3],
      -0.04,
      0.26,
      motionPivot,
      plush.wobbleUniform,
      3.45,
      (dt, elapsed, lookX, lookY) => {
        const actor = actors.black;
        const blinking = elapsed < actor.blinkEndAt;
        eyeL.lid.visible = eyeR.lid.visible = blinking;
        eyeL.lid.rotation.x = eyeR.lid.rotation.x = blinking ? 0.08 : -Math.PI * 0.52;

        let yawLook = lookX * 0.36;
        let pitchLook = -lookY * 0.22;

        if (state.mode === "passwordHidden" || state.mode === "passwordVisible") {
          yawLook = -0.45;
          pitchLook = -0.08;
        } else if (elapsed < lookAtEachOtherUntil) {
          yawLook = -0.42;
          pitchLook = -0.12;
        } else if (state.mode === "captcha") {
          yawLook = 0.44;
          pitchLook = -0.04;
        }

        const ease = Math.min(1, dt * 15);
        eyeL.pupilPivot.rotation.y += (yawLook - eyeL.pupilPivot.rotation.y) * ease;
        eyeR.pupilPivot.rotation.y += (yawLook - eyeR.pupilPivot.rotation.y) * ease;
        eyeL.pupilPivot.rotation.x += (pitchLook - eyeL.pupilPivot.rotation.x) * ease;
        eyeR.pupilPivot.rotation.x += (pitchLook - eyeR.pupilPivot.rotation.x) * ease;

        const earTwitch = state.mode === "username" || state.mode === "captcha" ? 0.14 : 0.04;
        leftEarPivot.rotation.z =
          0.16 + Math.sin(elapsed * 3.1) * earTwitch + actor.hopSpring.v * 0.05;
        rightEarPivot.rotation.z =
          -0.16 - Math.sin(elapsed * 3.1 + 0.7) * earTwitch - actor.hopSpring.v * 0.05;
      }
    );
  }

  // =========================================================================
  // 3. Yellow — 黄色毛绒花圈呆萌怪
  // =========================================================================
  {
    const motionPivot = new THREE.Group();
    const bodyGeo = makePlushCapsuleGeo(0.73, 2.48, 0.07, 0.86);
    const plush = createFluffyPlushMesh(bodyGeo, {
      baseColor: "#ffe47a",
      rootColor: "#deb240",
      tipColor: "#fff7cc",
      rimColor: "#fffdf0",
      shells: bodyShells,
      furLength: 0.135,
      density: 48,
      droop: 0.02,
      faceClear: [0, 1.7, 0.58, 0.46],
      faceClearZ: 0.35,
      renderOrderBase: 70,
    });
    motionPivot.add(plush.group);

    const nubGeo = new THREE.SphereGeometry(0.17, 12, 10);
    const nubL = createFluffyPlushMesh(nubGeo, {
      baseColor: "#ffe47a",
      rootColor: "#deb240",
      tipColor: "#fff7cc",
      rimColor: "#fffdf0",
      shells: subShells,
      furLength: 0.065,
      density: 44,
      renderOrderBase: 70,
    });
    nubL.group.position.set(-0.74, 1.12, 0.12);
    const nubR = createFluffyPlushMesh(nubGeo, {
      baseColor: "#ffe47a",
      rootColor: "#deb240",
      tipColor: "#fff7cc",
      rimColor: "#fffdf0",
      shells: subShells,
      furLength: 0.065,
      density: 44,
      renderOrderBase: 70,
    });
    nubR.group.position.set(0.74, 1.12, 0.12);
    motionPivot.add(nubL.group, nubR.group);

    const bobblePivot = new THREE.Group();
    bobblePivot.position.set(0, 2.66, 0.04);
    const donutGeo = new THREE.TorusGeometry(0.17, 0.075, 16, 28);
    const fluffyDonut = createFluffyPlushMesh(donutGeo, {
      baseColor: "#ff9ab0",
      rootColor: "#d67288",
      tipColor: "#ffd6e0",
      rimColor: "#fff2f6",
      shells: subShells,
      furLength: 0.055,
      density: 48,
      renderOrderBase: 70,
    });
    const centerPearl = new THREE.Mesh(new THREE.SphereGeometry(0.105, 16, 14), scleraMat);
    centerPearl.castShadow = true;
    const stemMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.035, 0.045, 0.2, 10),
      bobblePinkMat
    );
    stemMesh.position.y = -0.14;
    bobblePivot.add(fluffyDonut.group, centerPearl, stemMesh);
    motionPivot.add(bobblePivot);

    const eyeL = createBeadEye(0.105, yellowLidMat);
    const eyeR = createBeadEye(0.105, yellowLidMat);
    const eyeBaseL = new THREE.Vector3(-0.24, 1.92, 0.67);
    const eyeBaseR = new THREE.Vector3(0.24, 1.92, 0.67);
    eyeL.eyeGroup.position.copy(eyeBaseL);
    eyeR.eyeGroup.position.copy(eyeBaseR);

    const blushGeo = new THREE.SphereGeometry(0.13, 14, 10);
    blushGeo.scale(1.2, 0.65, 0.4);
    const blushL = new THREE.Mesh(blushGeo, blushPinkMat);
    const blushR = new THREE.Mesh(blushGeo, blushPinkMat);
    blushL.position.set(-0.44, 1.62, 0.64);
    blushR.position.set(0.44, 1.62, 0.64);
    blushL.rotation.y = -0.32;
    blushR.rotation.y = 0.32;

    const mouthAnchor = new THREE.Group();
    const mouthBase = new THREE.Vector3(0, 1.48, 0.71);
    mouthAnchor.position.copy(mouthBase);

    const mouthFlat = new THREE.Mesh(new THREE.CapsuleGeometry(0.046, 0.52, 6, 12), mouthMat);
    mouthFlat.rotation.z = Math.PI / 2;

    const mouthCurious = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.032, 12, 22), mouthMat);
    mouthCurious.visible = false;

    const smileCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.22, 0.06, 0),
      new THREE.Vector3(-0.1, -0.06, 0.03),
      new THREE.Vector3(0, -0.09, 0.04),
      new THREE.Vector3(0.1, -0.06, 0.03),
      new THREE.Vector3(0.22, 0.06, 0),
    ]);
    const mouthHappy = new THREE.Mesh(
      new THREE.TubeGeometry(smileCurve, 20, 0.04, 10, false),
      mouthMat
    );
    mouthHappy.visible = false;

    const mouthShocked = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.036, 12, 24), mouthMat);
    mouthShocked.scale.set(0.85, 1.25, 1);
    mouthShocked.visible = false;

    mouthAnchor.add(mouthFlat, mouthCurious, mouthHappy, mouthShocked);
    motionPivot.add(eyeL.eyeGroup, eyeR.eyeGroup, blushL, blushR, mouthAnchor);

    mountActor(
      "yellow",
      [1.76, 0, 1.05],
      -0.15,
      0.38,
      motionPivot,
      plush.wobbleUniform,
      3.3,
      (dt, elapsed, lookX, lookY) => {
        const actor = actors.yellow;
        const blinking = elapsed < actor.blinkEndAt;
        eyeL.lid.visible = eyeR.lid.visible = blinking;

        let ox = lookX * 0.09;
        let oy = lookY * 0.055;
        if (state.mode === "passwordHidden" || state.mode === "passwordVisible") {
          ox = -0.11;
          oy = 0.04;
        } else if (state.mode === "captcha") {
          ox = 0.12;
          oy = 0.03;
        }

        const ease = Math.min(1, dt * 14);
        eyeL.eyeGroup.position.x += (eyeBaseL.x + ox - eyeL.eyeGroup.position.x) * ease;
        eyeR.eyeGroup.position.x += (eyeBaseR.x + ox - eyeR.eyeGroup.position.x) * ease;
        eyeL.eyeGroup.position.y += (eyeBaseL.y + oy - eyeL.eyeGroup.position.y) * ease;
        eyeR.eyeGroup.position.y += (eyeBaseR.y + oy - eyeR.eyeGroup.position.y) * ease;

        mouthAnchor.position.x += (mouthBase.x + ox * 0.85 - mouthAnchor.position.x) * ease;
        mouthAnchor.position.y += (mouthBase.y + oy * 0.55 - mouthAnchor.position.y) * ease;

        const isCelebrate = elapsed < celebrateUntil || state.mode === "celebrate";
        const isError = elapsed < errorUntil || state.mode === "error";
        mouthFlat.visible =
          !isCelebrate && !isError && state.mode !== "captcha" && state.mode !== "passwordVisible";
        mouthHappy.visible = isCelebrate;
        mouthCurious.visible = !isCelebrate && !isError && state.mode === "captcha";
        mouthShocked.visible = !isCelebrate && (isError || state.mode === "passwordVisible");
        mouthAnchor.rotation.z = isError ? Math.sin(elapsed * 26) * 0.16 : 0;

        bobblePivot.rotation.z = Math.sin(elapsed * 2.8) * 0.08 + actor.hopSpring.v * 0.06;
        bobblePivot.rotation.y = elapsed * (isCelebrate ? 3.5 : 0.7);
      }
    );
  }

  // =========================================================================
  // 4. Orange — 橙色毛绒小胖团
  // =========================================================================
  {
    const motionPivot = new THREE.Group();
    const bodyGeo = makePlushDomeGeo(1.22, 1.98, 0.86);
    const plush = createFluffyPlushMesh(bodyGeo, {
      baseColor: "#ffa670",
      rootColor: "#de7c48",
      tipColor: "#ffe1cb",
      rimColor: "#fff4eb",
      shells: bodyShells,
      furLength: 0.14,
      density: 45,
      droop: 0.02,
      faceClear: [0, 1.02, 0.78, 0.42],
      faceClearZ: 0.45,
      renderOrderBase: 100,
    });
    motionPivot.add(plush.group);

    const nubGeo = new THREE.SphereGeometry(0.21, 14, 12);
    const nubL = createFluffyPlushMesh(nubGeo, {
      baseColor: "#ffa670",
      rootColor: "#de7c48",
      tipColor: "#ffe1cb",
      rimColor: "#fff4eb",
      shells: subShells,
      furLength: 0.07,
      density: 44,
      renderOrderBase: 100,
    });
    nubL.group.position.set(-1.14, 0.72, 0.24);
    const nubR = createFluffyPlushMesh(nubGeo, {
      baseColor: "#ffa670",
      rootColor: "#de7c48",
      tipColor: "#ffe1cb",
      rimColor: "#fff4eb",
      shells: subShells,
      furLength: 0.07,
      density: 44,
      renderOrderBase: 100,
    });
    nubR.group.position.set(1.14, 0.72, 0.24);
    motionPivot.add(nubL.group, nubR.group);

    const leafPivot = new THREE.Group();
    leafPivot.position.set(0.02, 1.96, 0.04);
    const leafMesh = makeSculptedLeafMesh(0.72, "#8cd683", "#56964e");
    leafMesh.rotation.z = 0.24;
    leafPivot.add(leafMesh);
    motionPivot.add(leafPivot);

    const eyeL = createBeadEye(0.118, orangeLidMat);
    const eyeR = createBeadEye(0.118, orangeLidMat);
    const eyeBaseL = new THREE.Vector3(-0.34, 1.08, 0.94);
    const eyeBaseR = new THREE.Vector3(0.34, 1.08, 0.94);
    eyeL.eyeGroup.position.copy(eyeBaseL);
    eyeR.eyeGroup.position.copy(eyeBaseR);

    const blushGeo = new THREE.SphereGeometry(0.16, 14, 10);
    blushGeo.scale(1.25, 0.65, 0.4);
    const blushL = new THREE.Mesh(blushGeo, blushOrangeMat);
    const blushR = new THREE.Mesh(blushGeo, blushOrangeMat);
    blushL.position.set(-0.64, 0.82, 0.88);
    blushR.position.set(0.64, 0.82, 0.88);
    blushL.rotation.y = -0.35;
    blushR.rotation.y = 0.35;

    motionPivot.add(eyeL.eyeGroup, eyeR.eyeGroup, blushL, blushR);

    mountActor(
      "orange",
      [-1.88, 0, 1.38],
      0.16,
      0.32,
      motionPivot,
      plush.wobbleUniform,
      2.65,
      (dt, elapsed, lookX, lookY) => {
        const actor = actors.orange;
        const blinking = elapsed < actor.blinkEndAt;
        eyeL.lid.visible = eyeR.lid.visible = blinking;

        let ox = lookX * 0.1;
        let oy = lookY * 0.06;
        if (state.mode === "passwordHidden" || state.mode === "passwordVisible") {
          ox = -0.12;
          oy = 0.04;
        } else if (state.mode === "captcha") {
          ox = 0.11;
          oy = 0.03;
        }

        const ease = Math.min(1, dt * 13);
        eyeL.eyeGroup.position.x += (eyeBaseL.x + ox - eyeL.eyeGroup.position.x) * ease;
        eyeR.eyeGroup.position.x += (eyeBaseR.x + ox - eyeR.eyeGroup.position.x) * ease;
        eyeL.eyeGroup.position.y += (eyeBaseL.y + oy - eyeL.eyeGroup.position.y) * ease;
        eyeR.eyeGroup.position.y += (eyeBaseR.y + oy - eyeR.eyeGroup.position.y) * ease;

        leafPivot.rotation.z = Math.sin(elapsed * 2.6 + 0.6) * 0.07 + actor.hopSpring.v * 0.05;
        nubL.group.position.y = 0.72 + Math.sin(elapsed * 3.2 + 0.4) * 0.04;
        nubR.group.position.y = 0.72 + Math.sin(elapsed * 3.2 + 1.4) * 0.04;
      }
    );
  }

  const allIds: CharId[] = ["purple", "black", "orange", "yellow"];

  const replayPop = () => {
    for (const id of allIds) {
      const a = actors[id];
      a.popSpring.x = 0.01;
      a.popSpring.v = 0;
      a.popSpring.target = 0.01;
      a.popWait = a.popDelay;
    }
  };

  const setState = (next: LoginInteractionState) => {
    const prevMode = state.mode;
    state = { ...next };

    const wasTyping = prevMode === "username" || prevMode === "passwordHidden";
    const nowTyping = next.mode === "username" || next.mode === "passwordHidden";
    if (!wasTyping && nowTyping) {
      lookAtEachOtherUntil = clockNow + 0.85;
    }

    if (next.mode === "passwordVisible") {
      nextPeekAt = clockNow + 1.2;
    } else {
      isPurplePeeking = false;
    }
  };

  const setPointer = (nx: number, ny: number) => {
    pointerX = THREE.MathUtils.clamp(nx, -1, 1);
    pointerY = THREE.MathUtils.clamp(ny, -1, 1);
  };

  const poke = (id: CharId): string => {
    const actor = actors[id];
    if (!actor) return "";
    actor.hopSpring.v += 5.4;
    actor.stretchSpring.v += 2.6;
    actor.yawSpring.v += (id === "orange" ? 1 : -1) * 1.5;
    actor.pokeCount += 1;
    const lines = CHAR_LINES[id];
    return lines[(actor.pokeCount - 1) % lines.length];
  };

  const triggerTypingTick = () => {
    actors.black.hopSpring.v += 0.9;
    actors.yellow.hopSpring.v += 0.7;
    actors.purple.stretchSpring.v += 0.5;
  };

  const triggerError = () => {
    errorUntil = clockNow + 0.95;
    for (const id of allIds) {
      actors[id].headShakeSpring.v += (id === "black" || id === "yellow" ? -1 : 1) * 9.5;
      actors[id].hopSpring.v += 1.6;
    }
  };

  const triggerCelebrate = () => {
    celebrateUntil = clockNow + 2.6;
    allIds.forEach((id, i) => {
      const a = actors[id];
      a.hopSpring.v += 6.2 + i * 0.7;
      a.stretchSpring.v += 2.8;
      a.yawSpring.v += (i % 2 === 0 ? 1 : -1) * 2.2;
    });
  };

  const update = (dt: number, elapsed: number) => {
    clockNow = elapsed;

    if (state.mode === "passwordVisible") {
      if (!isPurplePeeking && elapsed >= nextPeekAt) {
        isPurplePeeking = true;
        peekEndAt = elapsed + 0.85;
      } else if (isPurplePeeking && elapsed >= peekEndAt) {
        isPurplePeeking = false;
        nextPeekAt = elapsed + 2.2 + Math.random() * 2.2;
      }
    } else {
      isPurplePeeking = false;
    }

    const isError = elapsed < errorUntil || state.mode === "error";
    const isCelebrate = elapsed < celebrateUntil || state.mode === "celebrate";
    const isTyping = state.mode === "username" || state.mode === "passwordHidden";

    allIds.forEach((id, idx) => {
      const a = actors[id];

      if (a.popWait > 0) {
        a.popWait -= dt;
        if (a.popWait <= 0) {
          a.popSpring.target = 1;
          a.hopSpring.v += 2.6;
        }
      }
      const popScale = Math.max(0.01, a.popSpring.step(dt));

      if (elapsed >= a.nextBlinkAt) {
        a.blinkEndAt = elapsed + 0.14;
        a.nextBlinkAt = elapsed + 2.6 + Math.random() * 3.8;
      }

      let targetYaw = pointerX * 0.22;
      let targetLean = -pointerX * 0.055;
      let targetStretch = 1 + Math.sin(elapsed * 2.2 + idx * 1.1) * 0.015;
      let targetHop = 0;

      if (isCelebrate) {
        targetYaw = Math.sin(elapsed * 5 + idx) * 0.28;
        targetLean = Math.cos(elapsed * 6 + idx) * 0.09;
        targetStretch = 1.04 + Math.abs(Math.sin(elapsed * 6 + idx)) * 0.08;
        targetHop = Math.abs(Math.sin(elapsed * 6 + idx * 0.8)) * 0.36;
      } else if (isError) {
        targetYaw = Math.sin(elapsed * 22 + idx) * 0.28;
        targetLean = -0.06;
        targetStretch = 0.94;
      } else if (state.mode === "passwordHidden") {
        targetYaw = -0.44 - idx * 0.05;
        targetLean = 0.06;
        if (id === "purple") targetStretch = 1.08;
      } else if (state.mode === "passwordVisible") {
        targetYaw = isPurplePeeking && id === "purple" ? 0.34 : -0.52;
        targetLean = isPurplePeeking && id === "purple" ? -0.06 : 0.04;
      } else if (state.mode === "username") {
        const scan = (state.typingProgress - 0.5) * 0.22;
        targetYaw = 0.26 + scan;
        targetLean = -0.08;
        if (id === "purple") targetStretch = 1.09;
      } else if (state.mode === "captcha") {
        targetYaw = 0.32;
        targetLean = -0.1;
        targetStretch = 1.05;
      } else if (elapsed < lookAtEachOtherUntil) {
        targetYaw = id === "purple" || id === "orange" ? 0.28 : -0.28;
      }

      a.yawSpring.target = targetYaw;
      a.leanSpring.target = targetLean;
      a.stretchSpring.target = targetStretch;
      a.hopSpring.target = targetHop;
      a.headShakeSpring.target = 0;

      const yaw = a.yawSpring.step(dt) + a.headShakeSpring.step(dt) * 0.14;
      const lean = a.leanSpring.step(dt);
      const hop = Math.max(0, a.hopSpring.step(dt));
      const sy = THREE.MathUtils.clamp(a.stretchSpring.step(dt), 0.78, 1.24);
      const sxz = 1 / Math.sqrt(sy);

      a.motionPivot.rotation.y = yaw;
      a.motionPivot.rotation.z = lean;
      a.motionPivot.position.y = hop;
      a.motionPivot.scale.set(sxz * popScale, sy * popScale, sxz * popScale);

      const targetWobble = Math.min(
        1.5,
        (Math.abs(a.hopSpring.v) + Math.abs(a.yawSpring.v) + Math.abs(a.headShakeSpring.v)) * 0.14
      );
      a.wobbleUniform.value += (targetWobble - a.wobbleUniform.value) * Math.min(1, dt * 12);

      const lookX = isTyping ? 0.35 + (state.typingProgress - 0.5) * 0.4 : pointerX;
      const lookY = isTyping ? -0.15 : pointerY;
      a.updateDetail(dt, elapsed, lookX, lookY);
    });
  };

  const getSpeechAnchor = (id: CharId, out: THREE.Vector3) => {
    const a = actors[id];
    if (!a) return out.set(0, 3, 0);
    a.anchorGroup.getWorldPosition(out);
    out.y += a.headHeight * (a.motionPivot.scale.y || 1) + a.motionPivot.position.y;
    return out;
  };

  return {
    root,
    hinges,
    pickables,
    setState,
    setPointer,
    poke,
    replayPop,
    triggerTypingTick,
    triggerError,
    triggerCelebrate,
    update,
    getSpeechAnchor,
  };
}
