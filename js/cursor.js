/* The ink stays on the click point. A softer copy follows it and fades
   into the center as the pointer comes to rest. */
export function startCursor(el, reduced) {
  if (!el) return;
  const enabled = matchMedia("(any-pointer: fine) and (forced-colors: none)");
  const shade = el.querySelector(".cursor-shade");
  const center = el.querySelector(".cursor-center");
  let active = false, link = false, down = false;
  let target = null;
  let x = 0, y = 0, offsetX = 0, offsetY = 0;
  let hover = 0, press = 0, holdUntil = 0;
  let frame = 0, last = 0;
  let lastHover, lastPress;

  function wake() {
    if (active && !frame) frame = requestAnimationFrame(draw);
  }

  function hide() {
    target = null;
    if (!active) return;
    document.body.classList.remove("has-cursor");
    active = down = false;
    cancelAnimationFrame(frame);
    shade.style.opacity = 0;
    frame = last = holdUntil = press = offsetX = offsetY = 0;
  }

  function track(e) {
    if (!enabled.matches || e.pointerType === "touch" || !e.isPrimary) return hide();
    if (target !== e.target) {
      target = e.target;
      link = !!target.closest('a[href], button:enabled, summary, input[type="range"]');
      if (!link && target.closest("input, textarea, select, [contenteditable]")) return hide();
      el.classList.toggle("over-copy", link || !!target.closest(".panel"));
    }

    const nextX = Math.round(e.clientX), nextY = Math.round(e.clientY);
    if (active) {
      // Keep the shade in place as the main plus moves underneath it.
      offsetX += x - nextX;
      offsetY += y - nextY;
    } else {
      active = true;
      hover = Number(link);
      document.body.classList.add("has-cursor");
    }
    x = nextX;
    y = nextY;
    el.style.transform = `translate(${x}px, ${y}px)`;
    wake();
  }

  function draw(now) {
    frame = 0;
    const dt = last ? now - last : 16;
    last = now;
    const approach = (value, goal, ms) => {
      const delta = (value - goal) * Math.exp(-dt / ms);
      return reduced.matches || Math.abs(delta) < 0.005 ? goal : goal + delta;
    };

    // Even a click released between frames gets one short downstroke.
    const held = down || now < holdUntil;
    press = approach(press, Number(held), held ? 20 : 46);
    hover = approach(hover, Number(link), 44);

    // Ease over the reference's 50 ms sampling interval. Limit the
    // separation on fast sweeps and fade before the strokes can stack.
    const distance = Math.hypot(offsetX, offsetY);
    const follow = reduced.matches || distance < 0.25 ? 0
      : Math.min(1, 48 / distance) * Math.exp(-dt / 50);
    offsetX *= follow;
    offsetY *= follow;
    shade.style.transform = `translate(${offsetX}px, ${offsetY}px)`;
    shade.style.opacity = Math.min(1, distance * follow / 12);

    // Move the dashes out over links and in toward the tick on a press.
    if (hover !== lastHover || press !== lastPress) {
      lastHover = hover;
      lastPress = press;
      const open = hover * (1 - press);
      center.style.opacity = 1 - open;
      el.style.setProperty("--spread", `${4 * open - 2.5 * press}px`);
    }

    if (follow || hover !== Number(link) || press !== Number(down)) wake();
    else last = 0;
  }

  addEventListener("pointermove", track, { passive: true });
  addEventListener("pointerover", track);
  addEventListener("pointerdown", (e) => {
    track(e);
    if (!active || e.button !== 0) return;
    down = true;
    holdUntil = performance.now() + (reduced.matches ? 0 : 72);
  });
  addEventListener("pointerup", (e) => {
    if (e.button !== 0) return;
    down = false;
    wake();
  });
  addEventListener("pointercancel", hide);
  document.documentElement.addEventListener("pointerleave", hide);
  addEventListener("blur", hide);
  enabled.addEventListener("change", hide);
  reduced.addEventListener("change", wake);
}
