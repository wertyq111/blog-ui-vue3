import * as THREE from "three";

const palette = {
  morning: ["#cdddfc", "#ffebcb", "#fff0e1", "#fff0e2"],
  day: ["#93d6fc", "#f0f3cf", "#f8fdef", "#ffffff"],
  dusk: ["#ae86bf", "#ffa25e", "#f3a282", "#ffd3b1"],
  night: ["#1b214e", "#62639e", "#6867a2", "#a9b2ea"],
};
export type GrovePeriod = keyof typeof palette;

// 接触阴影随地表的前后层次绘制，保留模型烘焙的自阴影。
function shadows(scene: THREE.Scene, garden: boolean) {
  const y = garden ? 1036 : 1064;
  const spots = [
    [379, y - 2, -8, 188, 38, 0.57],
    [309, y - 3, 44, 67, 14, 0.67],
    [411, y - 3, 44, 67, 14, 0.67],
    ...(garden
      ? [
          [122, 1102, 135, 95, 20, 0.55],
          [-111, 1069, 185, 126, 28, 0.53],
          [677, 1079, 113, 106, 23, 0.5],
          [567, 1110, 132, 79, 14, 0.52],
          [815, 1048, 55, 150, 26, 0.41],
          [772, 1004, -120, 234, 30, 0.39],
          ...Array.from({ length: 10 }, (_, i) => [
            363 + 81 * Math.sin(2 * i),
            831 + i * 53,
            -510,
            114 + i * 5,
            37,
            i === 4 || i === 5 ? 0 : 0.38,
          ]),
        ]
      : [
          [155, 1055, 84, 71, 13, 0.45],
          [-46, 1154, 231, 112, 22, 0.58],
          [36, 1174, 221, 67, 14, 0.51],
          [590, 1248, 274, 96, 23, 0.54],
          [130, 745, -196, 108, 16, 0.3],
          [668, 737, -193, 113, 24, 0.5],
        ]),
  ];
  spots.push([474, y + 20, -17, 206, 37, 0.31]);
  const geometry = new THREE.PlaneGeometry(2, 2);
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: `varying vec2 p; varying float shade;
   void main(){p=(modelMatrix*vec4(position,1.)).xy;shade=instanceColor.r; gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 p; varying float shade;
   void main(){gl_FragColor=vec4(.12,.047,.036,shade*(1.-smoothstep(.0,1.,length(p))));
   #include <colorspace_fragment>
   }`,
  });
  const planes = new THREE.InstancedMesh(geometry, material, spots.length);
  spots.forEach(([x, y, z, w, h, s], i) => {
    planes.setMatrixAt(i, new THREE.Matrix4().makeScale(w, h, 1).setPosition(x - 360, 1280 - y, z));
    planes.setColorAt(i, new THREE.Color(s, s, s));
  });
  scene.add(planes);
  return planes;
}

export function groveLight(scene: THREE.Scene, garden: boolean, start: GrovePeriod) {
  const tones = palette[start].map((c) => new THREE.Color(c));
  // 局部坐标跟随袖子、衣身转动。对细织纹做屏幕采样过滤，避免小尺寸闪烁。
  function fabric(knit: boolean) {
    return new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      vertexColors: true,
      uniforms: { tint: { value: tones[3] }, knit: { value: knit ? 1 : 0 } },
      vertexShader: `varying vec3 shade, n, yarn;
        void main(){
          yarn=position*length(modelMatrix[0].xyz);
          n=normalMatrix*normal;
          shade=color.rgb;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader: `varying vec3 shade, n, yarn;
        uniform vec3 tint; uniform float knit;
        void main(){
          vec3 normal=normalize(n);
          float facing=abs(normal.z);
          float sun=dot(normal,normalize(vec3(-.9,.6,.28)));
          float rim=pow(1.-facing,2.2)*smoothstep(-.28,.75,sun);
          vec3 lit=shade*(.982+.061*sun);
          lit+=rim*vec3(.28,.14,.064);
          if(knit>.5){
            vec2 p=yarn.xy+vec2(.35,.24)*yarn.z;
            float resolve=1.-smoothstep(1.8,4.2,length(fwidth(p)));
            float stitch=cos(p.x*1.47+.56*sin(1.05*p.y))*cos(p.y*1.05);
            float slub=fract(sin(dot(floor(p*.54),vec2(17.64,84.37)))*4867.32)-.5;
            lit*=1.+(.054*stitch+.061*slub)*resolve;
            lit+=vec3(.075,.057,.049)*pow(1.-facing,1.65);
          }
          gl_FragColor=vec4(lit*tint,1.);
          #include <colorspace_fragment>
        }`,
    });
  }
  const actor = fabric(false),
    cloth = fabric(true);
  const clothing = new Set([
    "Jacket",
    "FreeArm",
    "FreeElbow",
    "Shoulder",
    "Elbow",
    "LeftHip",
    "RightHip",
    "Hero",
  ]);
  // 透过树冠的斑驳光，随远近和时段衰减。
  const world = new THREE.ShaderMaterial({
    vertexColors: true,
    side: THREE.DoubleSide,
    uniforms: { tint: { value: tones[2] }, time: { value: 0 } },
    vertexShader: `varying vec3 shade; varying vec3 p;
    void main(){p=(modelMatrix*vec4(position,1.)).xyz;shade=color.rgb;
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader: `uniform vec3 tint; uniform float time; varying vec3 p; varying vec3 shade;
    void main(){
      float x=p.x+.37*p.y;
      float ray=.5+.5*sin(.014*x+.9*cos(.032*x)+.11*sin(time*.31));
      float leaves=sin(.043*p.x+.8*cos(.025*p.y))*cos(.045*p.y+.7*sin(.031*x));
      float dapple=smoothstep(.32,.96,leaves*.28+ray);
      float edge=smoothstep(330.,810.,abs(p.x))+.36*(1.-smoothstep(0.,260.,p.y));
      float farMist=smoothstep(290.,945.,-p.z);
      float beam=exp(-pow(abs(p.x+.5*p.y-170.)/154.,2.));
      vec3 lit=shade*(1.05-.23*edge+.21*dapple)+vec3(.085,.067,.037)*dapple*(.26+farMist);
      lit+=vec3(.13,.093,.052)*beam*(.32+farMist);
      lit=mix(lit,vec3(.27,.31,.22),.045);
      lit=mix(lit,vec3(.96,.89,.6),farMist*(.14+.16*ray));
      gl_FragColor=vec4(lit*tint,1.);
      #include <colorspace_fragment>
    }`,
  });
  const sky = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { topColor: { value: tones[0] }, horizon: { value: tones[1] } },
    vertexShader: `varying float y; void main(){ y=(modelMatrix*vec4(position,1.)).y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform vec3 topColor,horizon;varying float y;
   void main(){gl_FragColor=vec4(mix(horizon,topColor,smoothstep(810.,1320.,y))+vec3(.23,-.05,-.009)*horizon.r*exp(-pow(abs(y-1050.)/154.,2.)),1.);
   #include <colorspace_fragment>
   }`,
  });
  const stream = new THREE.ShaderMaterial({
    vertexColors: true,
    side: THREE.DoubleSide,
    uniforms: { time: { value: 0 }, tint: { value: tones[2] } },
    vertexShader: `varying vec3 shade;varying vec2 p;
   void main(){shade=color.rgb;p=(modelMatrix*vec4(position,1.)).xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `uniform float time; uniform vec3 tint; varying vec3 shade; varying vec2 p;
   void main(){
    float wave=sin(.31*p.y+1.4*sin(.038*p.x+time*1.8)+time*2.)+sin(.48*p.y-.024*p.x-time*2.1);
    float glint=pow(max(0.,wave*.5),6.);
    gl_FragColor=vec4((shade+.02*wave+.24*glint)*tint,1.);
    #include <colorspace_fragment>
   }`,
  });
  const part = (name: string) => scene.getObjectByName(name)!;
  const hero = part("Hero");
  const materials = new Set<THREE.Material>();
  scene.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    materials.add(o.material);
    const name = o.parent?.name;
    o.material = name === "Sky" ? sky : name === "Brook" || name === "Cascade" ? stream : world;
  });
  materials.forEach((m) => m.dispose());
  hero.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.geometry.computeVertexNormals();
      o.material = clothing.has(o.parent!.name) ? cloth : actor;
    }
  });
  const shade = shadows(scene, garden);
  const specks = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { glow: { value: 0 }, tint: { value: new THREE.Color() } },
      vertexShader: `varying vec2 p;
        void main(){p=position.xy; gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
      fragmentShader: `uniform vec3 tint; uniform float glow; varying vec2 p;
        void main(){
          float d=length(p);
          float alpha=(1.-smoothstep(.11,.23,d))*.91+glow*.41*exp(-5.*d*d);
          gl_FragColor=vec4(tint,alpha);
          #include <colorspace_fragment>
        }`,
    }),
    52
  );
  specks.frustumCulled = false;
  scene.add(specks);
  const temp = new THREE.Object3D(),
    color = new THREE.Color();
  const butterflies = new THREE.InstancedMesh(
    new THREE.SphereGeometry(1, 10, 7),
    new THREE.MeshBasicMaterial(),
    12
  );
  butterflies.frustumCulled = false;
  scene.add(butterflies);
  for (let i = 0; i < 12; i++) butterflies.setColorAt(i, color.set(i % 2 ? 0x62baf4 : 0xb4efff));
  const far = part("Far");
  // 远处的树冠单独降采样，前景交互物仍按设备分辨率绘制。
  const background = new THREE.Scene();
  background.add(far, part("Sky"));
  const backdrop = new THREE.WebGLRenderTarget(1, 1, { samples: 4 });
  const cascade = garden ? null : part("Cascade");
  const landscape = new THREE.Scene();
  landscape.add(part("Grove"), part("Ground"), shade);
  if (cascade) landscape.add(cascade, part("Brook"));
  landscape.background = backdrop.texture;
  // 最靠近镜头的花草略微虚化，焦点留给脚边的花、蘑菇和手持道具。
  const layer = new THREE.WebGLRenderTarget(1, 1, { samples: 2 });
  const texel = new THREE.Vector2();
  const focus = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: { layer: { value: layer.texture }, texel: { value: texel } },
      vertexShader: `varying vec2 v;
      void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader: `uniform sampler2D layer; uniform vec2 texel; varying vec2 v;
      void main(){
        float edge=smoothstep(.27,.59,abs(v.x-.5));
        float front=1.-smoothstep(.02,.185,v.y);
        vec2 r=texel*(.43+.34*edge+front*1.8);
        vec3 c=texture2D(layer,v).rgb*.24;
        for(int i=0;i<8;i++){
          float a=float(i)*.785398;
          c+=texture2D(layer,v+vec2(cos(a),sin(a))*r).rgb*.095;
        }
        gl_FragColor=vec4(c*(1.-.1*edge-.094*front),1.);
        #include <colorspace_fragment>
      }`,
    })
  );
  focus.renderOrder = -10;
  focus.frustumCulled = false;
  scene.add(focus);
  return {
    resize(w: number, h: number) {
      backdrop.setSize(Math.ceil(0.43 * w), Math.ceil(0.43 * h));
      layer.setSize(w, h);
      texel.set(1 / w, 1 / h);
    },
    render(renderer: THREE.WebGLRenderer, camera: THREE.Camera) {
      renderer.setRenderTarget(backdrop);
      renderer.render(background, camera);
      renderer.setRenderTarget(layer);
      renderer.render(landscape, camera);
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
    },
    draw(
      t: number,
      dt: number,
      period: GrovePeriod,
      gaze: number,
      reduced: boolean,
      mushroomShadow: number
    ) {
      const mix = reduced ? 1 : 1 - Math.exp(-dt * 4.5);
      palette[period].forEach((v, i) => tones[i].lerp(color.set(v), mix));
      if (!garden) {
        shade.setColorAt(3, color.setScalar(0.45 * mushroomShadow));
        shade.instanceColor!.needsUpdate = true;
      }

      world.uniforms.time.value = t;
      stream.uniforms.time.value = t;
      if (cascade) cascade.position.y = 2.2 * Math.sin(15 * t);
      far.position.x = -15 * gaze;
      const night = period === "night";
      specks.material.uniforms.tint.value.set(night ? 0xffed92 : garden ? 0xffd7d4 : 0xffefbb);
      specks.material.uniforms.glow.value = night ? 1 : 0;
      butterflies.visible = !garden && !night;
      if (butterflies.visible) {
        for (let i = 0; i < 3; i++) {
          const a = t * 0.78 + i * 2.4;
          const cx = (i === 1 ? -1 : 1) * (278 + 56 * Math.sin(a)),
            cy = 473 + i * 105 + 48 * Math.cos(1.5 * a) + 10 * Math.sin(5 * a);
          const flap = 0.64 + 0.33 * Math.sin(17 * t + i);
          for (let j = 0; j < 4; j++) {
            const side = j < 2 ? -1 : 1;
            const lower = j % 2;
            temp.position.set(cx + side * 9 * flap, cy + 5 - lower * 10, 95);
            temp.scale.set((8 - lower * 2) * flap, 12 - lower * 5, 2);
            temp.rotation.z = -side * (0.74 - lower * 0.92) + 0.27 * Math.cos(a);
            temp.updateMatrix();
            butterflies.setMatrixAt(i * 4 + j, temp.matrix);
          }
        }
        butterflies.instanceMatrix.needsUpdate = true;
      }
      for (let i = 0; i < specks.count; i++) {
        const phase = i * 7.35 + t * 0.8;
        const x = Math.sin(9.7 * i) * 870 + Math.sin(phase) * 36;
        const y = night
          ? 520 + 368 * Math.sin(i * 1.32) + Math.cos(phase) * 44
          : 1290 - ((i * 183.4 + t * (13 + (i % 5) * 6)) % 1300);
        const r = (1.6 + 1.5 * Math.sin(phase * 1.7)) * (night ? 8 : 5);
        temp.position.set(x, y, Math.abs(x) > 241 ? 315 : -235);
        temp.scale.set(r * (garden && !night ? 2.1 : 1), r, r);
        temp.rotation.z = phase;
        temp.updateMatrix();
        specks.setMatrixAt(i, temp.matrix);
      }
      specks.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      background.traverse((node) => {
        if (node instanceof THREE.Mesh) node.geometry.dispose();
      });
      landscape.traverse((node) => {
        if (node instanceof THREE.Mesh) node.geometry.dispose();
      });
      shade.dispose();
      shade.material.dispose();
      layer.dispose();
      backdrop.dispose();
      sky.dispose();
      stream.dispose();
    },
  };
}
