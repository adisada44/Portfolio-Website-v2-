// A Hairline figure. The bench lets the pointer pose the cradle. Home supplies
// the strike interval so hovering never changes the rhythm.
const {
  Cam, clamp, disposer, facing, fillet, fit, mk, open, pointer, poly, prism,
  proj, put, rad, reducedMotion, register, rings, solid, spring, stepS,
} = HL;

const SCALE = 1.62, RADIUS = 12, LENGTH = 60, HEIGHT = 108;
const PIVOTS = [-2, -1, 0, 1, 2].map(i => i * 2 * RADIUS);
// Ordered from the striker to the outgoing ball. The short impulse dies out
// first, leaving a smaller pendulum swing that returns to contact on the beat.
const IMPULSE = [-0.15, 0.14, 0.28, 0.38, 0];
const FOLLOW = [0, 0.015, 0.05, 0.18, 1];
const DECAY_MS = 320;
const c = Math.cos(rad(33)), s = Math.sin(rad(33));
const world = (u, v, z) => [u * c + v * s, v * c - u * s, z];

function mount({ stage, svg, read, strikeInterval }, value) {
  const bag = disposer();
  const camera = Cam(45, 0.5, SCALE);
  const corners = [-1, 1].flatMap(side => [-1, 1].flatMap(end => [
    world(side * 110, end * 32, 0), world(side * 103, end * 21, HEIGHT + 3),
  ]));
  fit(camera, corners, 200, 166);
  const project = proj(camera), front = facing(camera);
  const P = (u, v, z) => project(...world(u, v, z));
  const visible = ({ nu, nv }) => front({ nu: nu * c + nv * s, nv: nv * c - nu * s });
  const [rim, inset] = rings(-110, -32, 110, 32, 9, 2);
  put(solid(svg), prism(P, visible, rim, inset, 0, 8));

  // Two bent rails, with the front rail covering the ends of the near wires.
  const rail = fillet([
    [-103, 8], [-103, 111], [103, 111], [103, 8],
    [97, 8], [97, 105], [-97, 105], [-97, 8],
  ], [2, 13, 13, 2, 2, 7, 7, 2], 8);
  function frame(v) {
    mk("path", { class: "sil", d: poly(rail.map(([u, z]) => P(u, v, z))) }, svg);
  }
  frame(-21);
  const balls = PIVOTS.map(u => {
    const wire = mk("path", { class: "nf" }, svg);
    const bob = mk("g", {}, svg);
    const r = RADIUS * SCALE;
    const edge = mk("ellipse", { class: "sil", rx: r, ry: r }, bob);
    const arc = Array.from({ length: 15 }, (_, i) => {
      const a = rad(193 + i * 4);
      return [(r - 4) * Math.cos(a), (r - 4) * Math.sin(a)];
    });
    mk("path", { class: "nf lo", d: open(arc) }, bob);
    return { u, wire, bob, edge, back: P(u, -21, HEIGHT), near: P(u, 21, HEIGHT) };
  });
  frame(21);

  function draw(ball, angle) {
    if (angle === ball.angle) return;
    ball.angle = angle;
    const point = P(ball.u + LENGTH * Math.sin(angle), 0, HEIGHT - LENGTH * Math.cos(angle));
    ball.wire.setAttribute("d", open([ball.back, point, ball.near]));
    ball.bob.setAttribute("transform", "translate(" + point.join(" ") + ")");
  }
  function pose(angle) {
    draw(balls[0], Math.min(angle, 0));
    draw(balls[4], Math.max(angle, 0));
  }
  function swingAt(elapsed) {
    // Start with just the left ball raised. Each half-period after that
    // begins with all five touching and reverses the direction of transfer.
    const beat = elapsed / strikeInterval + 0.5;
    const pass = Math.floor(beat);
    const phase = beat - pass;
    const right = pass % 2 === 1;
    const angle = rad(value) * Math.sin(Math.PI * phase) * (right ? 1 : -1);
    if (pass === 0) {
      pose(angle);
      return;
    }
    const impulse = Math.exp(-phase * strikeInterval / DECAY_MS);
    for (let i = 0; i < balls.length; i++) {
      const index = right ? i : balls.length - 1 - i;
      draw(balls[index], angle * (FOLLOW[i] + IMPULSE[i] * impulse));
    }
  }
  for (const ball of balls) draw(ball, 0);
  const hand = spring(-1);
  let selected = -1, highlighted = -1;
  function accent(index) {
    if (highlighted === index) return;
    if (highlighted >= 0) balls[highlighted].edge.classList.remove("hi");
    balls[index].edge.classList.add("hi");
    highlighted = index;
  }

  const start = performance.now();
  function tick(dt, now) {
    const playing = strikeInterval > 0 && !reducedMotion();
    const moving = strikeInterval === undefined && stepS(hand, dt);
    if (playing) swingAt(now - start);
    else pose(rad(value) * clamp(hand.x, -1, 1));
    accent(selected < 0 ? (balls[4].angle > -balls[0].angle ? 4 : 0) : selected);
    return playing || moving;
  }
  tick(0, start);
  // Reduced motion needs only the initial pose, with no listeners or frame loop.
  if (strikeInterval === 0) return { set: () => {}, destroy: () => svg.replaceChildren() };
  const loop = register(stage, tick);
  bag.add(loop.unregister);
  loop.wake();

  // Pick from the fixed span under the rails, never from the swinging bobs.
  const [left, top] = P(-100, -21, HEIGHT);
  const [right, bottom] = P(100, 21, 8);
  const centers = PIVOTS.map(u => P(u, 0, HEIGHT - LENGTH)[0]);
  function aim(point) {
    const [x, y] = point || [-1, -1];
    const outside = x < left || x > right || y < top || y > bottom;
    selected = outside ? -1 : clamp(Math.round((x - centers[0]) / (centers[1] - centers[0])), 0, 4);
    if (strikeInterval === undefined) hand.t = outside ? -1 : clamp((x - centers[2]) / (centers[4] - centers[2]), -1, 1);
    if (read) read.textContent = outside ? "rest" : "ball " + (selected + 1);
    loop.wake();
  }
  bag.add(pointer(stage, { move: aim, leave: () => aim(null) }));
  bag.add(() => svg.replaceChildren());
  return {
    set: next => { value = next; loop.wake(); },
    destroy: bag.dispose,
  };
}

hairline({
  name: "cradle",
  means: "Five suspended balls pass a swing from one end of Newton’s cradle to the other as the pointer moves across.",
  rules: [1, 3, 4, 6, 7, 8],
  range: [14, 27, 29],
  tour: [[125, 188], [200, 198], [280, 210], null],
  mount,
});
