import * as G from "./js/geometry.js";
import { Renderer, M4 } from "./js/renderer.js";

const message = `من لما تعرفنا على بعض وأنتي تعرفي اني مش أحسن إنسان يعرف يعبر عن مشاعره بالكلام
وحاليا وانا نكتب في هادي الرسالة انا حرفيا مش عارف شن حنقول فيها ولا شن حيكون محتواها لأني مش مخطط ليه

لكن اللي نبيك تعرفيه هوا أني صح مش بارع في التعبير بالكلام لكني فعلا نحاول نسعدك عقد ما نقدر بأفعالي
لاني ببساطة نفرح لما نشوفك فرحانة
ونضايق لما نشوفك مضايقة ونتعفلق اكثر لما نشوفك متعفلقة
ف نحاول على قد ما نقدر نفرحك ونبعدك عن مود الظغط سواء من أهلك او من قرايتك او من اي شي تاني

انتي بنسبة ليا مش شريكة حياة بس
انتي بنسبة ليا مكان انا نلجأله لما نحس فعلا اني محتاج مكان نلجأ له وفعلا معمرك قصرتي معاي
حتى فمشاكلنا وفي اسواء حالاتنا كنتي ديما اول شخص يصلح اي شي بينا
وهاذا شي كبير منك وانا نحترمه ويعنيلي هلبا

ف كل عام وانتي حبي ألوحيد وأن شاء الله تكوني جنبي ومرتي وأم لصغاري فأقرب وقت ممكن
وللوقت لي نقدر نجيبلك فيه باقة ورد ملموسة
ان شاء الله ونديرلك عيد ميلاد حقيقي فعلا

درتلك نفس باقة الروز اللي عجباتك
ونمنتى انها تعجبك مني

نحبك سج .`;
document.querySelector("#messageText").textContent = message;

// Palette tuned to the reference bouquet: deep red, rose pink and warm ivory.
G.FLOWER_COLORS.Pink = [238, 76, 100];
G.FLOWER_COLORS.Red = [190, 16, 34];
G.FLOWER_COLORS.Ivory = [244, 225, 186];
G.MIXED_SET.splice(0, G.MIXED_SET.length, "Red", "Pink", "Ivory");
const design = G.copyDesign(G.DEFAULT_DESIGN);
design.kinds = ["Roses"];
design.colors.Roses = G.MIXED;
design.babys_breath = false;
design.wrap_style = "Paper";
design.wrap_texture = "Two-tone";
design.wrap_color = "Cream";
design.bow_style = "Bow";
design.bow_color = "Pink";
design.size = "Large";

const canvas = document.querySelector("#bouquet");
const overlay = document.querySelector("#messageOverlay");
let renderer;
try {
  renderer = new Renderer(canvas, { shadowSize: matchMedia("(pointer: coarse)").matches ? 512 : 768 });
} catch (error) {
  console.error(error);
  document.querySelector("#webglError").hidden = false;
}

let scene = null;
let letter = null;
let yaw = 0.61;
let pitch = 8;
let last = performance.now();
let pointer = null;
let paused = false;

function openMessage() {
  if (!overlay.hidden) return;
  paused = true;
  overlay.hidden = false;
  document.querySelector("#closeMessage").focus();
}

function letterPolygon() {
  if (!scene || !letter) return null;
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const aspect = width / Math.max(height, 1);
  const fit = Math.max(1, scene.width / 0.82 / aspect / (scene.height / 0.7));
  const dist = (scene.camDist * fit * 1.04);
  const elevation = ((14 + pitch) * Math.PI) / 180;
  const eye = [0, dist * Math.sin(elevation), dist * Math.cos(elevation)];
  const normalize = (v) => {
    const length = Math.hypot(...v) || 1;
    return v.map((value) => value / length);
  };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const forward = normalize(eye.map((value) => -value));
  const right = normalize(cross(forward, [0, 1, 0]));
  const up = cross(right, forward);
  const scale = 1 / Math.tan(15 * Math.PI / 180);
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  const anchor = letter.pivot;
  const bounds = [[-9.12, -5.32], [9.12, -5.32], [9.12, 5.32], [-9.12, 5.32]];

  return bounds.map(([dx, dy]) => {
    const point = [anchor[0] - dy, anchor[1] + dx, anchor[2]];
    const relative = point.map((value, i) => value - scene.center[i]);
    const rotated = [cy * relative[0] + sy * relative[2], relative[1], -sy * relative[0] + cy * relative[2]];
    const fromEye = rotated.map((value, i) => value - eye[i]);
    const viewX = dot(right, fromEye);
    const viewY = dot(up, fromEye);
    const viewZ = -dot(forward, fromEye);
    const clipW = -viewZ;
    const ndcX = (scale / aspect) * viewX / clipW;
    const ndcY = scale * viewY / clipW;
    return [(ndcX + 1) * width / 2, (1 - ndcY) * height / 2];
  });
}

function pointOnLetter(x, y) {
  const polygon = letterPolygon();
  if (!polygon) return false;
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, yi] = polygon[i];
    const [xj, yj] = polygon[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function build() {
  return new Promise((resolve, reject) => {
    try {
      const worker = new Worker(new URL("./js/worker.js", import.meta.url), { type: "module" });
      worker.onmessage = (event) => {
        worker.terminate();
        if (event.data.error) reject(event.data.error);
        else resolve(event.data.scene);
      };
      worker.onerror = () => { worker.terminate(); reject(new Error("تعذر بناء الباقة")); };
      worker.postMessage({ id: 1, design });
    } catch (error) { reject(error); }
  });
}

function resize() {
  const dpr = Math.min(devicePixelRatio || 1, 1.5);
  const width = Math.max(1, Math.round(innerWidth * dpr));
  const height = Math.max(1, Math.round(innerHeight * dpr));
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  return [width, height];
}

function frame(now) {
  requestAnimationFrame(frame);
  if (!renderer || !scene) return;
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!paused && !pointer) yaw += dt * 0.12;
  const [width, height] = resize();
  const letterModel = M4.mul(
    M4.mul(M4.translate(letter.pivot), M4.rotZ(Math.PI / 2)),
    M4.translate(letter.pivot.map((value) => -value)),
  );
  renderer.render({ width, height, yaw, pitchDeg: pitch, zoom: 1, focus: [0, 0, 0],
    distMul: 1.04, partModels: { bouquet: M4.eye(), letter: letterModel }, shadows: true, view: scene });
}

canvas.addEventListener("pointerdown", (event) => {
  pointer = { id: event.pointerId, x: event.clientX, y: event.clientY, startX: event.clientX, startY: event.clientY, moved: false };
  canvas.setPointerCapture(event.pointerId);
});
canvas.addEventListener("pointermove", (event) => {
  if (!pointer || pointer.id !== event.pointerId) return;
  const dx = event.clientX - pointer.x;
  const dy = event.clientY - pointer.y;
  if (Math.hypot(event.clientX - pointer.startX, event.clientY - pointer.startY) > 8) pointer.moved = true;
  yaw += dx * 0.008;
  pitch = Math.max(-8, Math.min(26, pitch + dy * 0.16));
  pointer.x = event.clientX;
  pointer.y = event.clientY;
});
canvas.addEventListener("pointerup", (event) => {
  if (!pointer || pointer.id !== event.pointerId) return;
  const wasTap = !pointer.moved;
  pointer = null;
  const rect = canvas.getBoundingClientRect();
  if (wasTap && pointOnLetter(event.clientX - rect.left, event.clientY - rect.top)) openMessage();
});
canvas.addEventListener("pointercancel", () => { pointer = null; });
canvas.addEventListener("keydown", (event) => {
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    openMessage();
  }
});
document.querySelector("#closeMessage").addEventListener("click", () => {
  overlay.hidden = true;
  paused = false;
  canvas.focus();
});
overlay.addEventListener("click", (event) => {
  if (event.target === overlay) {
    overlay.hidden = true;
    paused = false;
    canvas.focus();
  }
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !overlay.hidden) {
    overlay.hidden = true;
    paused = false;
    canvas.focus();
  }
});

build().then((built) => {
  scene = built;
  letter = G.buildLetter(built);
  renderer.setPart("bouquet", built.mesh);
  renderer.setPart("letter", letter.mesh);
  requestAnimationFrame(frame);
}).catch((error) => {
  console.error(error);
  document.querySelector("#webglError").hidden = false;
});
