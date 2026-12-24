// The picture filters from paper-truck.html, with its night-time strengths.
import * as THREE from "three";

const FILTERS = [["bloom", "Bloom", 1], ["vignette", "Vignette", 1], ["dof", "Depth of field", 1], ["grade", "Warm colour", 1], ["grain", "Film grain", 1], ["ao", "Contact shadows", 1], ["stop", "Stop-motion", 0]];
const STORE = "mooncake-filters-2";
const any = (s) => FILTERS.some(([k]) => s[k]);
const only = (list) => Object.fromEntries(FILTERS.map(([k]) => [k, list.includes(k)]));
const defaults = () => Object.fromEntries(FILTERS.map(([k, , on]) => [k, !!on]));

/* ---- which filters are on ---- */

export function makeChoices() {
  const asked = new URLSearchParams(location.search).get("fx");
  let on = defaults(), mix = defaults();   // mix: what "All filters" brings back
  if (asked !== null) on = only(asked.split(","));
  else try {
    const s = JSON.parse(localStorage.getItem(STORE));
    if (s?.on && s.mix) { on = { ...only([]), ...s.on }; if (any(s.mix)) mix = { ...only([]), ...s.mix }; }
  } catch { /* storage blocked: keep the defaults */ }
  const save = () => { if (asked === null) try { localStorage.setItem(STORE, JSON.stringify({ on, mix })); } catch { /* same */ } };
  return {
    get on() { return on; },
    get any() { return any(on); },
    toggleAll() { if (any(on)) { mix = on; on = only([]); } else on = { ...mix }; save(); },
    toggle(k) { on = { ...on, [k]: !on[k] }; mix = any(on) ? on : defaults(); save(); },
    // Stop-motion holds the world for a twelfth of a second; the camera keeps gliding.
    worldTime: (t) => (on.stop ? Math.floor(t * 12 + 1e-6) / 12 : t),
  };
}

export function filterPanel(choices, panel, button) {
  const show = () => {
    for (const i of panel.querySelectorAll("input")) i.checked = i.name === "all" ? choices.any : choices.on[i.name];
    button.classList.toggle("off", !choices.any);
  };
  for (const [k, name] of [["all", "All filters"], ...FILTERS]) {
    const label = document.createElement("label"), input = document.createElement("input");
    input.type = "checkbox";
    input.name = k;
    input.setAttribute("role", "switch");
    input.onchange = () => { k === "all" ? choices.toggleAll() : choices.toggle(k); show(); };
    label.append(name, input);
    panel.append(label);
  }
  const open = (o) => { panel.hidden = !o; button.setAttribute("aria-expanded", o); };
  button.onclick = () => open(panel.hidden);
  addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key.toLowerCase() === "f") { choices.toggleAll(); show(); }
    else if (e.key === "Escape" && !panel.hidden) { open(false); button.focus(); }
  });
  show();
}

/* ---- drawing ---- */

function buildMaterials() {
  const vs = "varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}";
  const mat = (u, fs) => new THREE.ShaderMaterial({ uniforms: Object.fromEntries(Object.entries(u).map(([k, x]) => [k, { value: x }])), vertexShader: vs, fragmentShader: "varying vec2 v;\n" + fs, depthTest: false, depthWrite: false });
  const V2=()=>new THREE.Vector2(),dist='uniform sampler2D tDepth;uniform vec2 nf;float dist(vec2 p){float z=texture2D(tDepth,p).x;return nf.x*nf.y/(nf.y-z*(nf.y-nf.x));}\n';
  const coc='uniform vec4 focus;float coc(float d){return clamp((d-focus.y)/focus.w,0.,1.)-clamp((focus.x-d)/focus.z,0.,1.);}\n';
  const D=()=>({tDepth:null,nf:V2()});
  const materials = {
    ao:mat({...D(),px:V2(),view:V2(),R:1.15},dist+`uniform vec2 px,view;uniform float R;
      // on exact depth pixels, or steep surfaces shade themselves in stripes
      vec3 P(vec2 p){vec2 s=vec2(textureSize(tDepth,0));p=(floor(p*s)+.5)/s;float d=dist(p);return vec3((p*2.-1.)*view*d,-d);}
      void main(){vec3 c=P(v);float d=-c.z;if(d>70.){gl_FragColor=vec4(1.,d,0.,1.);return;}
        vec3 l=c-P(v-vec2(px.x,0.)),r=P(v+vec2(px.x,0.))-c,b=c-P(v-vec2(0.,px.y)),t=P(v+vec2(0.,px.y))-c;
        vec3 n=normalize(cross(abs(l.z)<abs(r.z)?l:r,abs(b.z)<abs(t.z)?b:t));
        float a=6.2832*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),s=0.,R2=R*R;vec2 rad=min(R/(2.*view*d),vec2(.09));
        for(int i=0;i<14;i++){float k=(float(i)+.5)/14.,q=a+float(i)*2.39996;vec3 w=P(v+vec2(cos(q),sin(q))*rad*k)-c;float vv=dot(w,w),f=max(R2-vv,0.)/R2;s+=f*f*max(dot(w,n)-.012-.0015*d,0.)/(vv+.02);}
        gl_FragColor=vec4(mix(clamp(1.-s*.4,0.,1.),1.,smoothstep(35.,70.,d)),d,0.,1.);}`),
    aoBlur:mat({t:null,dir:V2()},`uniform sampler2D t;uniform vec2 dir;void main(){vec2 c=texture2D(t,v).xy;float s=c.x,w=1.;for(int i=-3;i<=3;i++){if(i==0)continue;vec2 q=texture2D(t,v+dir*float(i)).xy;float k=exp(-float(i*i)*.12)*max(0.,1.-abs(q.y-c.y)*5.);s+=q.x*k;w+=k;}gl_FragColor=vec4(s/w,c.y,0.,1.);}`),
    mul:mat({t:null,tA:null},'uniform sampler2D t,tA;void main(){vec3 c=texture2D(t,v).rgb;float a=texture2D(tA,v).x;gl_FragColor=vec4(c*mix(vec3(.30,.22,.27),vec3(1.),a),1.);}'),
    half:mat({t:null,...D(),focus:new THREE.Vector4(),px:V2()},dist+coc+`uniform sampler2D t;uniform vec2 px;void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++)c+=min(texture2D(t,v+px*vec2(i<2?-.5:.5,(i==0||i==2)?-.5:.5)).rgb,vec3(3.));gl_FragColor=vec4(c*.25,coc(dist(v)));}`),
    dof:mat({t:null,rad:V2(),N:28},`uniform sampler2D t;uniform vec2 rad;uniform float N;void main(){vec4 c=texture2D(t,v);float cf=max(c.a,0.),wf=.35,wn=0.;vec3 F=c.rgb*.35,B=vec3(0.);
      for(int i=0;i<28;i++){if(float(i)>=N)break;float r=sqrt((float(i)+.5)/N),q=float(i)*2.39996;vec4 s=texture2D(t,v+vec2(cos(q),sin(q))*r*rad);
        float a=clamp((min(max(s.a,0.),cf)-r)*5.+1.,0.,1.)*step(.02,s.a),b=clamp((-s.a-r)*5.+1.,0.,1.)*step(s.a,-.02);F+=s.rgb*a;wf+=a;B+=s.rgb*b;wn+=b;}
      float A=clamp(wn/N*1.8,0.,1.);gl_FragColor=vec4(mix(F/wf,B/max(wn,.001),A),A);}`),
    bright:mat({t:null,thr:1},'uniform sampler2D t;uniform float thr;void main(){vec3 c=min(texture2D(t,v).rgb,vec3(4.));float l=max(c.r,max(c.g,c.b)),k=clamp((l-thr+.15)/.3,0.,1.);gl_FragColor=vec4(c*max(l-thr,k*k*.075)/max(l,.001),1.);}'),
    down:mat({t:null,px:V2()},'uniform sampler2D t;uniform vec2 px;void main(){gl_FragColor=(texture2D(t,v)*4.+texture2D(t,v+px)+texture2D(t,v-px)+texture2D(t,v+vec2(px.x,-px.y))+texture2D(t,v-vec2(px.x,-px.y)))/8.;}'),
    up:mat({t:null,tB:null,px:V2()},'uniform sampler2D t,tB;uniform vec2 px;void main(){vec4 s=(texture2D(t,v+px)+texture2D(t,v-px)+texture2D(t,v+vec2(px.x,-px.y))+texture2D(t,v-vec2(px.x,-px.y)))/6.+(texture2D(t,v+vec2(px.x*2.,0.))+texture2D(t,v-vec2(px.x*2.,0.))+texture2D(t,v+vec2(0.,px.y*2.))+texture2D(t,v-vec2(0.,px.y*2.)))/12.;gl_FragColor=texture2D(tB,v)+s*.85;}'),
    out:mat({t:null,tDof:null,tBloom:null,...D(),focus:new THREE.Vector4(),dof:0,bloom:0,grade:0,vig:0,grain:0,seed:0,asp:1,gpx:1},dist+coc+`uniform sampler2D t,tDof,tBloom;uniform float dof,bloom,grade,vig,grain,seed,asp,gpx;
      float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
      void main(){vec3 c=texture2D(t,v).rgb;
        if(dof>0.){vec4 b=texture2D(tDof,v);c=mix(c,b.rgb,max(smoothstep(.06,.45,coc(dist(v))),b.a));}
        if(bloom>0.)c+=texture2D(tBloom,v).rgb*bloom;
        gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
        c=clamp(gl_FragColor.rgb,0.,1.);c=mix(c*12.92,1.055*pow(c,vec3(.41666))-.055,step(.0031308,c));
        if(grade>0.){float l=dot(c,vec3(.299,.587,.114));vec3 w=mix(vec3(l),c,.94);w=vec3(.03,.024,.03)+w*vec3(.97,.966,.953);w=mix(w,w*vec3(1.02,1.,.96),smoothstep(.25,.95,l));c=mix(c,w,grade);}
        if(vig>0.){vec2 p=(v-.5)*vec2(mix(1.,asp,.45),mix(1.,1./asp,.2));c*=1.-vig*smoothstep(.2,.85,dot(p,p)*1.7);}
        if(grain>0.){vec2 p=floor(gl_FragCoord.xy/gpx);float n=h(p+seed*17.13)+h(p+91.7+seed*7.31)-1.,l=dot(c,vec3(.299,.587,.114));c+=n*grain*(.35+1.2*l*(1.-l)*2.);}
        gl_FragColor=vec4(c,1.);}`)};
  return materials;
}

export function makePost(renderer, scene, camera, choices) {
  const M = buildMaterials();
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
  const screen = new THREE.Mesh(g), flat = new THREE.Scene(), flatCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  screen.frustumCulled = false;
  flat.add(screen);

  let lite = matchMedia("(pointer:coarse)").matches, scale = 1, slow = 0, frames = 0, T = null;
  const buffer = new THREE.Vector2();

  function fit() {
    renderer.getDrawingBufferSize(buffer);
    const w = Math.max(2, Math.round(buffer.x * scale)), h = Math.max(2, Math.round(buffer.y * scale));
    if (T?.w === w && T.h === h) return;
    if (T) for (const r of [T.scene, T.base, T.half, T.blur, T.a1, T.a2, ...T.mip, ...T.sum]) r.dispose();
    const make = (k, o) => new THREE.WebGLRenderTarget(Math.ceil(w / k), Math.ceil(h / k), { type: THREE.HalfFloatType, depthBuffer: false, ...o });
    T = {
      w, h, scene: make(1, { samples: 4, depthBuffer: true, depthTexture: new THREE.DepthTexture(w, h) }),
      base: make(1), half: make(2), blur: make(2), a1: make(2), a2: make(2), mip: [2, 4, 8, 16, 32].map((k) => make(k)), sum: [2, 4, 8, 16].map((k) => make(k)),
    };
  }

  function pass(m, to, u) {
    for (const k in u) {
      const x = m.uniforms[k];
      if (x.value?.isVector2 || x.value?.isVector4) x.value.copy(u[k]); else x.value = u[k];
    }
    screen.material = m;
    renderer.setRenderTarget(to);
    renderer.render(flat, flatCamera);
  }

  // focus: nearest sharp, farthest sharp, near falloff, far falloff. light: 0 (faded out) to 1.
  function draw(t, focus, light) {
    fit();
    const F = choices.on, V = (x, y) => new THREE.Vector2(x, y), px = (r, k = 1) => V(k / r.width, k / r.height);
    const nf = V(camera.near, camera.far), depth = { tDepth: T.scene.depthTexture, nf };
    let src = T.scene.texture;
    renderer.setRenderTarget(T.scene);
    renderer.render(scene, camera);
    if (F.ao) {
      const th = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      pass(M.ao, T.a1, { ...depth, px: px(T.a1), view: V(th * camera.aspect, th) });
      pass(M.aoBlur, T.a2, { t: T.a1.texture, dir: V(1 / T.a1.width, 0) });
      pass(M.aoBlur, T.a1, { t: T.a2.texture, dir: V(0, 1 / T.a1.height) });
      pass(M.mul, T.base, { t: src, tA: T.a1.texture });
      src = T.base.texture;
    }
    if (F.dof) {
      const r = T.h * 0.0052;
      pass(M.half, T.half, { t: src, ...depth, focus, px: px(T.scene) });
      pass(M.dof, T.blur, { t: T.half.texture, rad: V(r / T.w, r / T.h), N: lite ? 12 : 28 });
    }
    if (F.bloom) {
      pass(M.bright, T.mip[0], { t: src, thr: 0.82 });
      for (let i = 1; i < 5; i++) pass(M.down, T.mip[i], { t: T.mip[i - 1].texture, px: px(T.mip[i - 1]) });
      for (let i = 3; i >= 0; i--) {
        const below = i === 3 ? T.mip[4] : T.sum[i + 1];
        pass(M.up, T.sum[i], { t: below.texture, tB: T.mip[i].texture, px: px(below, 0.75) });
      }
    }
    pass(M.out, null, {
      t: src, tDof: T.blur.texture, tBloom: T.sum[0].texture, ...depth, focus,
      dof: F.dof ? 1 : 0, bloom: F.bloom ? 0.5 : 0, grade: F.grade ? light : 0, vig: F.vignette ? 0.27 : 0, grain: F.grain ? 0.022 * light : 0,
      seed: Math.floor(t * 18) % 97, asp: camera.aspect, gpx: Math.max(1, Math.round(renderer.getPixelRatio())),
    });
  }

  // If playback stays slow: lighter depth of field first, then a lower working resolution.
  function watchSpeed(dt) {
    if (dt > 0.25 || document.hidden) return;
    slow += dt;
    if (++frames < 60) return;
    const average = slow / frames;
    slow = frames = 0;
    if (average < 0.026) return;
    if (!lite && choices.on.dof) lite = true;
    else if (scale > 0.6) scale = Math.max(0.6, scale - 0.2);
  }
  return { draw, watchSpeed };
}
