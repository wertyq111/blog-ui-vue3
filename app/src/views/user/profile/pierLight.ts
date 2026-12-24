import * as THREE from "three";

const palettes = {
  morning: [0xf6bbae, 0xfff0c7, 0xffffff, 0xffffff, 0xffefc3, -265, 710],
  day: [0x64baf1, 0xd9f9ff, 0xfaffff, 0x98f1ff, 0xfffadd, -245, 1065],
  dusk: [0x896aa6, 0xffb16d, 0xffbd9c, 0xf4a99c, 0xffdf96, -240, 768],
  night: [0x161b46, 0x5b79a0, 0x92a7de, 0x416697, 0xfff7d7, -231, 989],
};
export type PierTime = keyof typeof palettes;

// 天空、海水、烘焙过的角色和道具共用一次时段过渡，不修改原始顶点色。
export function pierLight(
  time: PierTime,
  scene: THREE.Scene,
  sea: THREE.ShaderMaterial,
  paint: THREE.MeshBasicMaterial,
  view: THREE.OrthographicCamera
) {
  const colors = palettes[time].slice(0, 5).map((value) => new THREE.Color(value));
  const disk = new THREE.Vector2(palettes[time][5], palettes[time][6]);
  const night = { value: Number(time === "night") };
  const sky = new THREE.Mesh(
    new THREE.PlaneGeometry(4200, 1100),
    new THREE.ShaderMaterial({
      uniforms: {
        high: { value: colors[0] },
        low: { value: colors[1] },
        light: { value: colors[4] },
        disk: { value: disk },
        night,
        time: sea.uniforms.time,
      },
      vertexShader: `
        varying vec2 point;
        void main() {
          point = (modelMatrix * vec4(position,1.)).xy;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
        }`,
      fragmentShader: `
        uniform vec3 high, low, light;
        uniform vec2 disk;
        uniform float night, time;
        varying vec2 point;
        float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
        void main(){
          float h = clamp((point.y - 671.)/630.,0.,1.);
          vec3 col = mix(low, high, pow(h, .82));
          vec2 cell = floor(point/58.);
          float k = hash(cell);
          vec2 star = (fract(point/58.) - .2 - .6 * vec2(k, hash(cell+1.))) * 58.;
          float spark = (1.-smoothstep(.5, 3.3, length(star))) * step(.57,k);
          col += night * spark * (.74+.25*sin(time*1.6+k*83.)) * smoothstep(0.,.24,h);
          float d = length(point-disk);
          float r = mix(56.,39.,night);
          col = mix(col, light, exp(-d*d / 25800.) * mix(.45,.19,night));
          col = mix(col,light,1.-smoothstep(r-2.,r+2.,d));
          gl_FragColor=vec4(col,1.);
        }`,
    })
  );
  sky.position.set(0, 1160, -1240);
  sky.raycast = () => {};
  scene.add(sky);
  const target = new THREE.Color();
  sea.uniforms.tintSea = { value: colors[3] };
  sea.uniforms.disk = { value: disk };
  sea.uniforms.light = { value: colors[4] };
  sea.uniforms.night = night;

  function draw(key: PierTime, dt: number, reduced: boolean) {
    const blend = reduced ? 1 : 1 - Math.exp(-4.2 * dt);
    const palette = palettes[key];
    colors.forEach((color, i) => color.lerp(target.setHex(palette[i]), blend));
    disk.x = THREE.MathUtils.lerp(disk.x, Math.max(view.left + 80, palette[5]), blend);
    disk.y = THREE.MathUtils.lerp(disk.y, palette[6], blend);
    night.value = THREE.MathUtils.lerp(night.value, Number(key === "night"), blend);
    paint.color.copy(colors[2]);
  }
  return { draw, dispose: () => sky.material.dispose() };
}
