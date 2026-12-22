/* ==========================================================================
   Screen — the band's picture, typed. Whatever background is showing is
   drawn here in characters: a grid of cells in the page's typewriter face,
   each struck with the character whose ink matches the light at that spot
   (a point where the picture is faint, a heavy figure where it is bright),
   and struck harder the brighter it is.

   The backgrounds themselves (js/field.js, js/slats.js, js/topography.js,
   js/flowers.js) draw small pictures on canvases that are never shown;
   this reads each
   one the moment it has been drawn, a few texels to a character. A change
   of background is made here as well: while two are in view each cell
   takes the mix of their light, so the characters step from one picture
   to the next in place, and no two pictures ever lie over one another.

   One loop draws everything: the backgrounds take their frames from this
   screen (see `source`), and it types what they drew in that same frame.

   A picture is ink on nothing, struck in the theme's ink, a character to
   a cell of the page's grid; or it is a picture in parts (js/flowers.js),
   which says spot by spot what is there: in what colour, and from which
   characters of its own it is to be struck. So a stem is typed as a
   stroke in its green and a bloom's heart as a figure in its yellow, in
   characters smaller than the page's, on a finer grid laid over the
   page's (see PARTS, OWN).

   A picture has no edge here. Where its light sinks below the lightest
   character's, its points go on, fewer and fainter, until none is left
   (see THIN), so that it thins out into the paper. And where the page's
   own words lie over the band, the cells under and about them make way
   (see setWay; js/clearing.js says which), by degrees, so the picture
   parts around the words.
   ========================================================================== */

import { INK, EASE } from "./field.js";

/* The characters, any order: they are sorted by the ink each lays down
   (measured as drawn), and each takes over at the light that matches its
   ink. Points, strokes, marks and figures, never a word: a picture.
   Chosen so that their inks are about evenly spaced in Lekton (from a
   point at 0.11 of the heaviest's ink to 1), no two alike. */
export const RAMP = ".-:+*<xo#0%@";
const STEPS = 16; // the most characters the shader ranks

/* The type: its size (CSS px), and the cell it is struck into, in ems.
   Lekton advances half an em; the cell is wider than that and no taller
   than the type, so the grid is open across and close down, and samples
   the picture about evenly both ways. */
const TYPE = { size: 9, column: 0.78, row: 1 };
const FAMILY = '"Lekton", "Courier New", ui-monospace, monospace';

/* How the characters are struck, by theme. Light type on dark paper reads
   heavier than it is, and dark type on light paper lighter: the thin,
   soft-edged characters that glow on the dark page come out pale and
   blurred on the light one. So on the light page their edges are firmed
   (the soft edge of a stroke, from the first to the second of `firm`, as
   shares of full ink, is drawn out to nothing and all: a solid core with
   a narrow rim, and a stroke thinner than a pixel still struck whole),
   and the faint ones are struck harder (`faintest`: how hard the faintest
   character is struck; 1: all alike). The firming is gentler where a
   pixel is a whole CSS px or near it (`coarse`: under 1.5 to a CSS px),
   or the dense characters would close up. `boldBelow`: the pixel ratio
   under which they are set bold. On the dark page that keeps thin strokes
   on coarse screens; firmed, the regular cut keeps them by itself. */
const STRIKE = {
  dark: { boldBelow: 1.5, firm: null, faintest: 0.5 },
  light: { boldBelow: 0, firm: { fine: [0.05, 0.5], coarse: [0.1, 0.62] }, faintest: 0.82 },
};

/** How RAMP's characters are drawn for a theme at a pixel ratio: their
    weight, and the firming of their edges, if any (see STRIKE). */
function strikeFor(theme, dpr) {
  const { boldBelow, firm } = STRIKE[theme] || STRIKE.dark;
  return { weight: dpr < boldBelow ? 700 : 400, firm: firm && (dpr < 1.5 ? firm.coarse : firm.fine) };
}

/** One of RAMP's characters struck in a palette's ink ({ ink, paper,
    theme }) on a cell of its paper, aw × ah device px, the way the screen
    strikes it for that theme (centered; its weight and firming from
    strikeFor): a small canvas. The waves that cross the page are made of
    these (js/wave.js). (The character is struck alone and then
    laid on the paper, as a cell is drawn: the same pixels.) */
export function strikeTile(character, aw, ah, dpr, { ink, paper, theme }) {
  const { weight, firm } = strikeFor(theme, dpr);
  const em = TYPE.size * dpr;
  const glyph = document.createElement("canvas");
  glyph.width = aw;
  glyph.height = ah;
  const g = glyph.getContext("2d", { willReadFrequently: !!firm });
  g.font = `${weight} ${em}px ${FAMILY}`;
  g.textAlign = "center";
  g.textBaseline = "alphabetic";
  g.fillStyle = ink;
  g.fillText(character, aw / 2, Math.round(ah / 2 + em * 0.3));
  if (firm) firmUp(g, 0, 0, aw, ah, firm);
  const tile = document.createElement("canvas");
  tile.width = aw;
  tile.height = ah;
  const t = tile.getContext("2d");
  t.fillStyle = paper;
  t.fillRect(0, 0, aw, ah);
  t.drawImage(glyph, 0, 0);
  return tile;
}

/** Firms the ink in a rectangle of a 2D canvas: alpha between `from` and
    `to` is drawn out to 0–1, on a smooth step. */
function firmUp(ctx, x, y, w, h, [from, to]) {
  const image = ctx.getImageData(x, y, w, h);
  const { data } = image;
  for (let i = 3; i < data.length; i += 4) {
    const t = Math.min(Math.max((data[i] / 255 - from) / (to - from), 0), 1);
    data[i] = Math.round(255 * t * t * (3 - 2 * t));
  }
  ctx.putImageData(image, x, y);
}

/* How fast the view's contrast follows it (1/s), as the backgrounds'
   opacity does, and in two stages as it does (RATE and EASE in
   js/field.js). */
const CONTRAST_RATE = 3.2;

/* Thinning out. Light below the lightest character's (its step) still
   strikes that character, a point, in a share of the cells: all of them at
   `to` of that step, none at `from` of it, between them the cells whose
   turn has come (each has its own, spread evenly over the screen: see
   evenTurns). A cell's point comes in over `soft` of the way, struck
   fainter until then, so that points neither pop in nor out. */
const THIN = { from: 0.3, to: 1, soft: 0.3 };

/* Settling. The picture settles against the two rulers: toward either,
   what is brighter than a point is struck lighter, so that nothing heavy
   stands against them, while its points run on to the ruler (the
   backgrounds leave this to the screen while they are typed: dimmed whole,
   a picture's quiet end falls below the lightest character and is cut off
   in a straight line). `bottom` and `top`: how far in the settling
   reaches, as a share of the rows, and how much of its weight a cell keeps
   at the ruler itself; `floor`: the light it leaves alone (a point's). */
const SETTLE = { bottom: [0.26, 0.3], top: [0.12, 0.5], floor: 0.085 };

/* Making way (see setWay): how fast a cell gives way to words set over it
   (1/s), and how fast the picture comes back once they have gone. */
const WAY_RATE = { open: 16, close: 4.5 };

/* Gathering. About the pointer, where it is on words the page has marked
   so (a list's row: see setWay), the picture does not give way to them: it
   gathers against them. Only the cells at the words' ink stay empty (those
   that have made way `hold[0]` to `hold[1]` of the way: within some 9 px
   of the ink, and thinning out to 12; and the cells in among the words,
   between a line's first letter and its last or between two lines, are
   not marked at all (js/clearing.js) and make way as they always did: so
   nothing is struck in a title that could be read with it), its points
   run on up to those, and what is brighter than a point is struck up to
   1 + `boost` times as bright, most at the ink and no more by where a
   cell has made way `rim` of the way. So the surface the pointer lifts,
   which the words would otherwise blank where it is highest, wells up
   along their upper and lower edges and goes along them with the
   pointer. `reach`: how far from the pointer that holds (CSS px, falling
   off as a bell does). It follows the pointer as the field's own lift
   does (`follow`, `rise`: 1/s, RATE in js/field.js). */
const GATHER = { reach: 110, boost: 2, rim: 0.8, hold: [0.66, 0.84], follow: 9, rise: 4 };

/* The pictures: texels per CSS px (three or four to a character each way,
   which this averages), and the most that can show at once: the light
   pass has a sampler for each. They are the pictures struck in the
   theme's ink, as many as there are backgrounds of that kind (MODES in
   js/background.js). A picture in parts is not one of them: it shows
   besides, through passes of its own (ownPass), so a run of quick
   changes through every background still has each one that is fading on
   the screen, the last one asked for among them. */
export const RATIO = 0.5;
const PICTURES = 3;

/* PARTS. A background may hand over a picture in parts (see source): one
   in which every texel says what is there. Its colour is the colour that
   spot is struck in. Its alpha is two numbers in one byte: which of the
   picture's own sets of characters the spot is struck from, counted from
   1, times 8; and how heavily, in eight steps (0: nothing there). The
   sets come with the picture, OWN.each characters to a set, lightest
   first, and with them the light at which each takes over from the one
   before (`steps`). (So the picture is numbers as well as colours: it is
   taken in as it is, with nothing smoothed between two texels, and its
   canvas does not scale its colours by its alpha.)

   A cell is typed from the parts that lie in it, read at nine spots. Of
   those, the one whose set comes last in the picture's list has the cell:
   a bloom's heart is not lost among its petals, nor a petal behind a
   stem. It is struck in that part's colour there, with the character of
   its set that the part's light in the cell asks for: its mean over the
   nine spots (a part that only reaches into the cell gets a lighter
   character than one that fills it), or toward its most (the picture's
   tone: gain, curve, peak), so that a thin stem still gets its stroke.
   And as hard as the theme strikes a character of that light (STRIKE's
   `faintest`), in the picture's colour, whichever the page: the colours
   are the picture's own to choose (and its own to turn gray: the page's
   palette, js/background.js, is not this screen's affair). */

/* A picture in parts is typed in cells of its own, smaller than the
   page's, so that a bloom has characters enough to be told by: `size`,
   their type, CSS px (the page's is TYPE.size; at that size they would be
   the page's cells as they stand); `column`, `row`: their cell, in ems
   of it. Their grid is laid over the page's, from the same corner.
   `strike`: how large a character is struck for its cell (1: it fits; up
   to 2: it reaches half way into each neighbour, and they overlap).
   `weight`, and `firm`: its soft edges drawn out, as on the light page
   (see firmUp), which at this size is what keeps a stroke a stroke
   (null, both: as the page's characters are drawn for the theme, see
   strikeFor). `each`: characters to a set. `scale`: the texels of the
   picture to a cell, across (it is drawn that fine: see ownScale). */
const OWN = { size: 6, column: 0.78, row: 1, strike: 1, weight: 700, firm: [0.08, 0.6], each: 4, scale: 3.5 };

/** How many texels to a CSS px a picture in parts needs (RATIO at the
    least, a texel to a CSS px at the most). */
export const ownScale = () => Math.min(1, Math.max(RATIO, OWN.scale / (OWN.size * OWN.column)));

/** A cell of a picture in parts, CSS px: its width and height (for the
    picture to be drawn to: what is smaller than a cell is a mark). */
export const ownCell = () => [OWN.size * OWN.column, OWN.size * OWN.row];

const VERTEX = `
attribute vec2 corner;
void main() { gl_Position = vec4(corner, 0.0, 1.0); }
`;

const HEAD = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec2 uGrid;    // columns, rows
uniform vec2 uCell;    // a cell, canvas px
uniform vec2 uOrigin;  // the grid's bottom-left corner, canvas px

// A cell's light, kept to 1/65025 in two bytes of a texel (one byte is too
// coarse for it to follow its light smoothly: see uFollow).
vec4 pack(float v) {
  float s = clamp(v, 0.0, 1.0) * 255.0;
  return vec4(floor(s) / 255.0, fract(s), 0.0, 1.0);
}
float unpack(vec4 t) { return t.r + t.g / 255.0; }
`;

/* A change turns each cell over in its own time, within this share of the
   change, so that the new picture comes through in drifts (see `order`). */
const TURN = 0.4;

/* How long a cell's light takes to follow the pictures (s, the time
   constant): a change of character eases in over a few frames, and light
   that hovers at a character's edge doesn't flicker across it. */
const FOLLOW = 0.06;

/* Written once for the passes that share them (as GLSL): how much of a
   change has reached a cell this late in the order; the light settled
   against the rulers (see SETTLE), at `bottom` rows from the bottom one
   and `top` from the top; and the light gathered at words a cell has made
   way for by `made` (see GATHER). */
const REACHED = `float reached(float progress, float late) {
  return smoothstep(0.0, 1.0, clamp((progress - late * ${(1 - TURN).toFixed(3)}) / ${TURN.toFixed(3)}, 0.0, 1.0));
}`;
const settling = (bottom, top) => `  float kept = mix(uSettle.z, 1.0, smoothstep(0.0, uSettle.x, ${bottom}))
    * mix(uSettle.w, 1.0, smoothstep(0.0, uSettle.y, ${top}));
  light = min(light, ${SETTLE.floor.toFixed(3)}) + max(light - ${SETTLE.floor.toFixed(3)}, 0.0) * kept;`;
const gathering = (made) => `min(min(light, ${SETTLE.floor.toFixed(3)}) + max(light - ${SETTLE.floor.toFixed(3)}, 0.0)
      * (1.0 + ${GATHER.boost.toFixed(2)} * smoothstep(0.0, ${GATHER.rim.toFixed(2)}, ${made})), 1.0) * (1.0 - smoothstep(${GATHER.hold[0].toFixed(2)}, ${GATHER.hold[1].toFixed(2)}, ${made}))`;

/* Pass 1, one fragment per cell: the light there, from the pictures in
   view. A picture's light is its alpha (they are ink on nothing), read at
   nine filtered taps across the cell: their mean, or toward their
   brightest (`peak`) for a picture of thin lines, which a cell should
   catch wherever one crosses it.

   While two pictures are in view the cell takes the mix of their light,
   the share of each set by how far the change has come in that cell: a
   cell turns over between its place in the order × (1 − TURN) and that
   plus TURN of the way through, so each passes through the characters
   between the old and the new. The shares come from running totals of how
   strongly each picture shows, in the switch's own order, which keeps them
   adding up to the whole and moving smoothly however a change is
   overtaken. A picture re-typed (retype) turns over the same way, from the
   light as it was. Last, the cell's light follows all that from where it
   was a frame ago (uFollow).

   A picture in parts has no light here, and none of the three samplers:
   it is typed in its own characters, by passes of its own (ownPass).
   While one is in view this pass is built a second way (`parts`): the
   running totals come in worked out, each picture's share of the order
   as where it starts and where it ends, with the share of the picture in
   parts among them left empty. (Without one the pass is word for word
   what it was before there were such pictures, so the other backgrounds
   are typed by the very same program.) */
const lightPass = (parts) => `${HEAD}
uniform vec2 uCanvas;         // canvas size, px
uniform sampler2D uPicture0;
uniform sampler2D uPicture1;
uniform sampler2D uPicture2;
${parts ? `uniform vec3 uFrom;           // where each one's share of the switch's order starts (a running total of how strongly the pictures show),
uniform vec3 uTo;             // and where it ends` : `uniform vec3 uShown;          // how strongly each shows (shares of 1), in the switch's order`}
uniform vec4 uTone0;          // each picture's tone: gain, curve, peak, spread (see source)
uniform vec4 uTone1;
uniform vec4 uTone2;
uniform sampler2D uOrder;     // when each cell turns over in a change (0 first, 1 last)
uniform sampler2D uBefore;    // the light as it was when the picture was re-typed
uniform float uRetype;        // how far that has come (1: done)
uniform sampler2D uPrevious;  // the light a frame ago
uniform float uFollow;        // how far the light follows the pictures this frame (1: at once)

float light(sampler2D picture, vec2 at, vec2 apart, vec4 tone) {
  float sum = 0.0;
  float most = 0.0;
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      float a = texture2D(picture, at + vec2(float(x), float(y)) * apart * tone.w).a;
      sum += a;
      most = max(most, a);
    }
  }
  return pow(clamp(mix(sum / 9.0, most, tone.z) * tone.x, 0.0, 1.0), tone.y);
}

// How much of a change has reached a cell this late in the order.
${REACHED}

void main() {
  vec2 cell = floor(gl_FragCoord.xy);
  vec2 here = (cell + 0.5) / uGrid;
  vec2 at = (uOrigin + (cell + 0.5) * uCell) / uCanvas;
  vec2 apart = uCell / (3.0 * uCanvas);
  float late = texture2D(uOrder, here).r;
${parts ? `  float sum = 0.0;
  if (uTo.x > uFrom.x) sum += (reached(uTo.x, late) - reached(uFrom.x, late)) * light(uPicture0, at, apart, uTone0);
  if (uTo.y > uFrom.y) sum += (reached(uTo.y, late) - reached(uFrom.y, late)) * light(uPicture1, at, apart, uTone1);
  if (uTo.z > uFrom.z) sum += (reached(uTo.z, late) - reached(uFrom.z, late)) * light(uPicture2, at, apart, uTone2);` : `  float c1 = reached(uShown.x, late);
  float c2 = reached(uShown.x + uShown.y, late);
  float c3 = reached(uShown.x + uShown.y + uShown.z, late);
  float sum = 0.0;
  if (uShown.x > 0.0) sum += c1 * light(uPicture0, at, apart, uTone0);
  if (uShown.y > 0.0) sum += (c2 - c1) * light(uPicture1, at, apart, uTone1);
  if (uShown.z > 0.0) sum += (c3 - c2) * light(uPicture2, at, apart, uTone2);`}
  float target = clamp(sum, 0.0, 1.0);
  if (uRetype < 1.0) target = mix(unpack(texture2D(uBefore, here)), target, reached(uRetype, late));
  gl_FragColor = pack(mix(unpack(texture2D(uPrevious, here)), target, uFollow));
}
`;

/* Pass 2, over the canvas: each pixel finds its cell, the cell its
   character, and the character's own pixel is struck in the theme's ink.
   The view sets how hard the whole screen is struck (its opacity), and
   its contrast: above 1 the light spreads from PIVOT (brighter above it,
   darker below), so that the picture stands out where nothing lies over
   it; below 1 it gathers toward PIVOT, an even, quiet texture under words.

   While a picture in parts is in view the pass is built a second way
   (`parts`; without one it is word for word what it was): that picture's
   own characters are struck as well, over the page's cells (see OWN, and
   pass 1b, ownPass, which works out what each is struck with). Each
   pixel finds the cell of theirs it lies in, and the neighbours whose
   characters reach it. */
const PIVOT = 0.12;
const typedPass = (parts) => `${HEAD}
uniform sampler2D uLight;        // one texel per cell
uniform sampler2D uType;         // the characters side by side, lightest first
uniform float uCount;            // how many
uniform float uSteps[${STEPS}];  // the light at which each takes over
uniform vec3 uInk;
uniform float uFaintest;
uniform float uOpacity;          // the view's: how hard the whole screen is struck
uniform float uContrast;         // the view's: how far the light spreads about PIVOT
uniform sampler2D uOrder;        // g: each cell's turn as the points thin out (see THIN)
uniform sampler2D uWay;          // r: how far each cell has made way for the page's words; g: whether the picture gathers at them (see GATHER)
uniform vec4 uNear;              // the pointer: where it is (canvas px), how strongly it is there, its reach (px)
uniform vec3 uThin;              // THIN: from, to, soft
uniform vec4 uSettle;            // SETTLE: rows it reaches from the bottom and the top, the weight kept at each
${parts ? `uniform vec2 uSpan;              // the share of the switch's order the picture in parts has: from, to (see ownPass)
uniform sampler2D uOwn;          // a texel per cell of its own: the colour it is struck in, and (a) its light
uniform sampler2D uOwnSet;       // and (r) which of the picture's sets it is struck from (0: none)
uniform sampler2D uOwnType;      // those characters side by side, set after set, each set lightest first, each in its box
uniform float uOwnCount;         // how many
uniform float uOwnSteps[${OWN.each}];      // the light at which each of a set's takes over
uniform vec2 uOwnGrid;           // their columns, rows
uniform vec2 uOwnCell;           // a cell of theirs, canvas px
uniform vec2 uOwnOrigin;         // their grid's bottom-left corner, canvas px
uniform vec2 uOwnBox;            // a character's box, px: its cell or more (then they overlap)

// How much of a change has reached a cell this late in the order (as in the light pass).
${REACHED}

// One of the picture's own characters at a pixel: its colour there, times how hard it is struck, and that.
vec4 struckBy(vec2 px, vec2 cell) {
  if (cell.x < 0.0 || cell.y < 0.0 || cell.x >= uOwnGrid.x || cell.y >= uOwnGrid.y) return vec4(0.0);
  vec2 within = px - (uOwnOrigin + (cell + 0.5) * uOwnCell) + 0.5 * uOwnBox;
  if (within.x < 0.0 || within.y < 0.0 || within.x >= uOwnBox.x || within.y >= uOwnBox.y) return vec4(0.0);
  float set = floor(texture2D(uOwnSet, (cell + 0.5) / uOwnGrid).r * 255.0 + 0.5);
  if (set < 0.5) return vec4(0.0);
  vec4 its = texture2D(uOwn, (cell + 0.5) / uOwnGrid);
  float index = -1.0;
  for (int i = 0; i < ${OWN.each}; i++) index += step(uOwnSteps[i], its.a);
  float struck = mix(uFaintest, 1.0, its.a);
  if (index < 0.0) {
    // Too faint for a character: its set's point, fainter the fainter the light.
    struck *= smoothstep(uOwnSteps[0] * uThin.x, uOwnSteps[0] * uThin.y, its.a);
    index = 0.0;
  }
  float column = (set - 1.0) * ${OWN.each}.0 + index;
  float ink = texture2D(uOwnType, vec2((column * uOwnBox.x + within.x) / (uOwnCount * uOwnBox.x), within.y / uOwnBox.y)).a;
  return vec4(its.rgb, 1.0) * (ink * struck);
}

// The picture's own characters at a pixel: its own cell's, and those of
// the neighbours near enough to reach it, struck over one another (what
// one leaves bare the next can ink).
vec4 own(vec2 px) {
  vec2 at = px - uOwnOrigin;
  vec2 cell = floor(at / uOwnCell);
  vec2 side = step(0.5 * uOwnCell, at - cell * uOwnCell) * 2.0 - 1.0;
  vec4 a = struckBy(px, cell);
  vec4 b = struckBy(px, cell + vec2(side.x, 0.0));
  vec4 c = struckBy(px, cell + vec2(0.0, side.y));
  vec4 d = struckBy(px, cell + side);
  float weight = a.a + b.a + c.a + d.a;
  if (weight <= 0.0) return vec4(0.0);
  float cover = 1.0 - (1.0 - a.a) * (1.0 - b.a) * (1.0 - c.a) * (1.0 - d.a);
  return vec4((a.rgb + b.rgb + c.rgb + d.rgb) * (cover / weight), cover);
}
` : ""}
void main() {
  vec2 at = gl_FragCoord.xy - uOrigin;
  vec2 cell = floor(at / uCell);
  vec2 within = at - cell * uCell;
  vec2 here = (cell + 0.5) / uGrid;
${parts ? `  // The page's characters keep the share of the cell the other pictures
  // have, and the picture's own are struck over them. (Where the others
  // have none, the page's are not worked out at all.)
  float late = texture2D(uOrder, here).r;
  float others = 1.0 - (reached(uSpan.y, late) - reached(uSpan.x, late));
  gl_FragColor = vec4(0.0);
  if (others != 0.0) {
` : ""}  float light = unpack(texture2D(uLight, here));
  light = clamp(${PIVOT.toFixed(3)} + (light - ${PIVOT.toFixed(3)}) * uContrast, 0.0, 1.0);
${settling("cell.y + 0.5", "uGrid.y - cell.y - 0.5")}
  vec4 way = texture2D(uWay, here);
  float made = light * (1.0 - way.r);
  if (way.g > 0.5 && way.r > 0.0 && uNear.z > 0.0) {
    // About the pointer, on words marked so, the light gathers at them.
    vec2 off = uOrigin + (cell + 0.5) * uCell - uNear.xy;
    float near = uNear.z * exp(-dot(off, off) / (uNear.w * uNear.w));
    float gathered = ${gathering("way.r")};
    made = mix(made, gathered, near);
  }
  light = made;
  float index = -1.0;
  for (int i = 0; i < ${STEPS}; i++) index += step(uSteps[i], light);
  float struck = mix(uFaintest, 1.0, light);
  if (index < 0.0) {
    // Too faint for a character: a point still, in the cells whose turn
    // has come, fainter the nearer its turn is to being the last.
    float share = smoothstep(uSteps[0] * uThin.x, uSteps[0] * uThin.y, light);
    float there = clamp((share - texture2D(uOrder, here).g * (1.0 - uThin.z)) / uThin.z, 0.0, 1.0);
    index = there > 0.0 ? 0.0 : -1.0;
    struck *= there;
  }
  float ink = 0.0;
  if (index >= 0.0) {
    ink = texture2D(uType, vec2((index * uCell.x + within.x) / (uCount * uCell.x), within.y / uCell.y)).a;
  }
  float strength = ink * struck * uOpacity;
  gl_FragColor = vec4(uInk * strength, strength);
${parts ? `  gl_FragColor *= others;
  }
  gl_FragColor = min(gl_FragColor + own(gl_FragCoord.xy) * uOpacity, 1.0);
` : ""}}
`;

/* Pass 1b, while a picture in parts is in view, one fragment per cell of
   its own grid (see OWN), run twice: once for which of the picture's sets
   the cell is struck from (`set`), and once for the colour it is struck
   in and its light (see PARTS for both). The light is then as the view
   has it: with its contrast, settled against the rulers, and making way
   for the page's words, all as pass 2 does for the page's own cells
   (typedPass); on a finer grid than the page's by degrees between its
   cells, so that the picture parts round the words and not in steps. In
   a change the picture has its share of each of the page's cells, as any
   picture has (see lightPass). (It is never re-typed: what a project's
   signature does to it, and a change of palette, are the picture's own
   to draw.) */
const ownPass = (set) => `${HEAD}
uniform vec2 uCanvas;            // canvas size, px
uniform sampler2D uPicture;      // the picture in parts
uniform vec2 uSpan;              // its share of the switch's order: from, to (running totals of how strongly the pictures show)
uniform sampler2D uOrder;        // the page's cells: when each turns over in a change
uniform sampler2D uWay;          // the page's cells: how far each has made way for words; whether the picture gathers at them
uniform vec2 uOwnGrid;           // its columns, rows
uniform vec2 uOwnCell;           // a cell of its own, canvas px
uniform vec2 uOwnOrigin;         // its grid's bottom-left corner, canvas px
uniform vec3 uTone;              // its tone: gain, curve, peak (see source)
uniform vec3 uInk;               // the theme's
uniform float uContrast;         // the view's
uniform vec4 uNear;              // the pointer (see typedPass)
uniform vec4 uSettle;            // SETTLE (see typedPass)

${REACHED}

// How far the page's cell at (column, row) has made way.
float way(vec2 cell) {
  return texture2D(uWay, (clamp(cell, vec2(0.0), uGrid - 1.0) + 0.5) / uGrid).r;
}

void main() {
  vec2 mine = floor(gl_FragCoord.xy);
  vec2 centre = uOwnOrigin + (mine + 0.5) * uOwnCell;
  vec2 apart = uOwnCell / (3.0 * uCanvas);

  // The parts in the cell, at nine spots: the one whose set comes last has it.
  float set = 0.0;
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      float code = floor(texture2D(uPicture, centre / uCanvas + vec2(float(x), float(y)) * apart).a * 255.0 + 0.5);
      if (mod(code, 8.0) > 0.5) set = max(set, floor(code / 8.0));
    }
  }
${set ? `  gl_FragColor = vec4(set / 255.0, 0.0, 0.0, 1.0);
}` : `
  // That part over the cell: its colour, and its light (the mean over the nine spots, or toward the most).
  vec3 colour = vec3(0.0);
  float sum = 0.0, most = 0.0, count = 0.0;
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec4 texel = texture2D(uPicture, centre / uCanvas + vec2(float(x), float(y)) * apart);
      float code = floor(texel.a * 255.0 + 0.5);
      float level = mod(code, 8.0) / 7.0;
      if (level > 0.0 && abs(floor(code / 8.0) - set) < 0.5) {
        colour += texel.rgb;
        sum += level;
        most = max(most, level);
        count += 1.0;
      }
    }
  }
  vec3 ink = count > 0.0 ? colour / count : uInk;
  float light = count > 0.0 ? pow(clamp(mix(sum / 9.0, most, uTone.z) * uTone.x, 0.0, 1.0), uTone.y) : 0.0;

  // As the view has it.
  vec2 across = (centre - uOrigin) / uCell; // where that is, in the page's cells
  vec2 here = (clamp(floor(across), vec2(0.0), uGrid - 1.0) + 0.5) / uGrid;
  float late = texture2D(uOrder, here).r;
  light = clamp(${PIVOT.toFixed(3)} + (light - ${PIVOT.toFixed(3)}) * uContrast, 0.0, 1.0);
${settling("across.y", "uGrid.y - across.y")}
  vec2 corner = floor(across - 0.5);
  vec2 between = across - 0.5 - corner;
  float given = mix(mix(way(corner), way(corner + vec2(1.0, 0.0)), between.x),
    mix(way(corner + vec2(0.0, 1.0)), way(corner + 1.0), between.x), between.y);
  float made = light * (1.0 - given);
  if (texture2D(uWay, here).g > 0.5 && given > 0.0 && uNear.z > 0.0) {
    vec2 off = centre - uNear.xy;
    float near = uNear.z * exp(-dot(off, off) / (uNear.w * uNear.w));
    float gathered = ${gathering("given")};
    made = mix(made, gathered, near);
  }

  // Its share of the page's cell it lies in, while a change turns that over.
  gl_FragColor = vec4(ink, made * (reached(uSpan.y, late) - reached(uSpan.x, late)));
}`}
`;

/* The texture unit each pass reads each of its samplers from, for good:
   set once its program has linked (see linked). */
const UNITS = {
  light: { uPicture0: 0, uPicture1: 1, uPicture2: 2, uOrder: 3, uBefore: 4, uPrevious: 5 },
  own: { uPicture: 0, uOrder: 1, uWay: 2 },
  typed: { uLight: 0, uType: 1, uOrder: 2, uWay: 3, uOwn: 4, uOwnSet: 5, uOwnType: 6 },
};

/* The order in which the cells turn over in a change (0 first, 1 last),
   a texel per cell as GL holds them (row 0 at the bottom): soft patches a
   dozen or so cells across with a ragged edge, drifting across the band
   (SWEEP: how much the drift leads the patches), ranked so that as many
   cells turn over in every moment of a change. A picture re-typed turns
   over from the left; a change to a background further along the switch
   comes in from the right, and back from the left. (The texel's second
   byte is the cell's turn as points thin out: see evenTurns.) */
const SWEEP = 0.5;

/* Every cell's turn (0–1) for a tile of TILE × TILE cells that repeats: an
   order in which any share of the cells, taken from the first, lies evenly
   over the tile, neither in clumps nor in rows (a blue-noise mask, made by
   void-and-cluster: the first tenth are spread out by trading each
   tightest cluster for the largest void; then the rest are ranked, taking
   cells out of the tightest clusters and putting them into the largest
   voids). Points that thin out by it do so like a mist, not like static. */
export const TILE = 32;
let turns = null;

export function evenTurns() {
  if (turns) return turns;
  const n = TILE, count = n * n;
  const near = new Float32Array(count); // how much a cell weighs on another, by their offset (wrapping)
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const dx = Math.min(x, n - x), dy = Math.min(y, n - y);
      near[y * n + x] = Math.exp(-(dx * dx + dy * dy) / 4.5);
    }
  }
  const on = new Uint8Array(count);
  const crowd = new Float32Array(count); // how crowded each cell is by the ones that are on
  const put = (i, sign) => {
    on[i] = sign > 0 ? 1 : 0;
    const px = i % n, py = (i - px) / n;
    for (let y = 0, at = 0; y < n; y++) {
      const row = ((y - py + n) % n) * n;
      for (let x = 0; x < n; x++, at++) crowd[at] += sign * near[row + ((x - px + n) % n)];
    }
  };
  const pick = (state, sign) => { // the tightest cluster (on, most crowded) or the largest void (off, least)
    let best = -1, value = -Infinity;
    for (let i = 0; i < count; i++) {
      if (on[i] === state && sign * crowd[i] > value) { value = sign * crowd[i]; best = i; }
    }
    return best;
  };
  let seed = 7;
  const first = Math.floor(count / 10);
  for (let k = 0; k < first;) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const i = Math.floor((seed / 4294967296) * count);
    if (!on[i]) { put(i, 1); k++; }
  }
  for (let guard = 0; guard < 4 * count; guard++) {
    const cluster = pick(1, 1);
    put(cluster, -1);
    const hole = pick(0, -1);
    put(hole, 1);
    if (hole === cluster) break;
  }
  const rank = new Float32Array(count);
  const start = on.slice(), startCrowd = crowd.slice();
  for (let k = first - 1; k >= 0; k--) {
    const cluster = pick(1, 1);
    put(cluster, -1);
    rank[cluster] = k;
  }
  on.set(start);
  crowd.set(startCrowd);
  for (let k = first; k < count; k++) {
    const hole = pick(0, -1);
    put(hole, 1);
    rank[hole] = k;
  }
  turns = rank.map((r) => (r + 0.5) / count);
  return turns;
}

function turnOrder(cols, rows) {
  const hash = (x, y) => {
    const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
    return s - Math.floor(s);
  };
  // Value noise on a lattice `scale` cells apart, from `shift` (in its
  // steps), over the grid: each corner is hashed once, for every cell
  // whose patch it bounds.
  const lattice = (scale, shift) => {
    const from = Math.floor(shift);
    const w = Math.floor((cols - 1) / scale + shift) - from + 2, h = Math.floor((rows - 1) / scale + shift) - from + 2;
    const corners = new Float64Array(w * h);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) corners[j * w + i] = hash(from + i, from + j);
    return (x, y) => {
      const ix = Math.floor(x), iy = Math.floor(y);
      const fx = x - ix, fy = y - iy;
      const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
      const at = (iy - from) * w + ix - from;
      const a = corners[at], b = corners[at + 1], c = corners[at + w], d = corners[at + w + 1];
      return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
    };
  };
  const coarse = lattice(13, 0), fine = lattice(4.5, 17);
  const n = cols * rows;
  const value = new Float32Array(n);
  let lo = Infinity, hi = -Infinity;
  for (let y = 0, i = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++, i++) {
      const patches = 0.65 * coarse(x / 13, y / 13) + 0.35 * fine(x / 4.5 + 17, y / 4.5 + 17);
      const v = SWEEP * (x / cols) + (1 - SWEEP) * patches + 0.05 * hash(x + 3.7, y + 3.7);
      value[i] = v;
      if (v < lo) lo = v;
      if (v > hi) hi = v;
    }
  }
  // Ranked through a histogram (sorting would take longer for nothing).
  const BINS = 4096;
  const bin = (v) => Math.min(BINS - 1, Math.floor(((v - lo) / (hi - lo || 1)) * BINS));
  const count = new Uint32Array(BINS);
  for (let i = 0; i < n; i++) count[bin(value[i])]++;
  const rank = new Float32Array(BINS);
  for (let b = 0, below = 0; b < BINS; b++) {
    rank[b] = (below + count[b] / 2) / n;
    below += count[b];
  }
  const even = evenTurns();
  const data = new Uint8Array(n * 4);
  for (let y = 0, i = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++, i++) {
      data[i * 4] = Math.round(rank[bin(value[i])] * 255);
      data[i * 4 + 1] = Math.round(even[(y % TILE) * TILE + (x % TILE)] * 255);
      data[i * 4 + 3] = 255;
    }
  }
  return data;
}

/** Starts the screen on `canvas`. `onRestore` runs when a lost WebGL
    context is back and the pictures have to be drawn again; `onError` if
    the screen can't draw (`working` is then false). Its frames run either
    way, so the backgrounds that take them keep drawing. With `still`
    (reduced motion) a cell takes its light at once. `onLayout(layout)`
    runs whenever the grid is laid out (see layout), for the page to set
    its frame on the same grid (js/frame.js). */
export function createScreen(canvas, { theme = "dark", still = false, onRestore = () => {}, onError = () => {}, onLayout = () => {} } = {}) {
  const gl = canvas.getContext("webgl", {
    alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false,
  });
  let parallel = null;       // KHR_parallel_shader_compile, where the browser has it (see init)
  const slots = [];          // the pictures (see source)
  const waiting = new Map(); // the frames asked for, by id
  let asked = 0;
  let raf = 0;
  let framing = false;       // inside this screen's frame, running the backgrounds'
  let gone = false;
  let broken = !gl;
  let lost = false;
  let stale = true;          // the screen is out of date apart from any picture
  let busyUntil = 0;         // a change runs until then: keep typing every frame
  const contrast = { now: 1, lead: 1, goal: 1, at: 0 }; // the view's (see typedPass), gliding to its goal after its lead
  let ink = INK[theme] || INK.dark;
  let look = STRIKE[theme] ? theme : "dark"; // the theme the characters are struck for (see STRIKE)
  let own = null;            // the cells and characters of a picture in parts: { cols, rows, cell, x, y, box, now, set, type } (see setOwn)
  let size = { w: 1, h: 1, dpr: 1 }; // the canvas, px
  let cell = [1, 1];         // a cell, px
  let grid = { cols: 1, rows: 1, x: 0, y: 0 };
  let type = null;           // { texture, count, steps, key }: the characters
  let typeface = "";         // what they were drawn in
  let programs = null;
  let parted = null;         // { light, ink, set, typed }: the programs that type instead while a picture in parts is in view (see forParts)
  let cells = null;          // per cell, a texel each: { now, then, before, order, cols, rows } (see setCells)
  let history = false;       // `now` holds light typed before (otherwise a cell takes its light at once)
  let lastTyped = 0;         // when it was typed (frame time)
  let unlit = true;          // the cells hold no light: none has been typed since they were made (a picture in parts brings none)
  let settleUntil = 0;       // after a change the cells go on following their light until then
  let retyping = null;       // { start, duration }: a picture re-typed (see retype)
  let way = null;            // the cells making way for words: { goal, now, data, live, count, moving, at } (see setWay)
  const near = { x: 0, y: 0, tx: 0, ty: 0, strength: 0, target: 0, at: 0 }; // the pointer, as the picture gathers about it (see setPointer)
  let blank = null;
  let corners = null;
  let arrive;
  const ready = new Promise((resolve) => (arrive = resolve));

  /* --- Frames: one requestAnimationFrame for the screen and everything
     it shows. Callbacks asked for during a frame run in the next, as with
     the browser's own. */
  function arm() {
    if (raf || gone) return;
    const now = performance.now();
    const typing = !broken && !lost && (stale || now < busyUntil || now < settleUntil || !!retyping || contrast.now !== contrast.goal || !!way?.moving || near.strength !== near.target);
    if (waiting.size || typing) raf = requestAnimationFrame(frame);
  }

  function frame(now) {
    raf = 0;
    if (gone) return;
    const due = [...waiting.values()];
    waiting.clear();
    framing = true;
    for (const callback of due) {
      try { callback(now); }
      catch (error) { queueMicrotask(() => { throw error; }); } // reported, and the rest still run
    }
    framing = false;
    if (!broken && !lost) {
      try { compose(now); } catch (error) { failed(error); }
    }
    arm();
  }

  function failed(error) {
    if (broken) return;
    broken = true;
    arrive();
    onError(error);
  }

  /* --- The grid and the characters. */

  /** Sizes the canvas and lays the grid over it, with a row and a column
      through the middle (the intro's line falls along one row). Across,
      the cells cut off at the window's two edges are cut evenly. Down,
      the rows are whole: the page makes the band as tall as a whole count
      of them (js/frame.js), so that its first and last stand against the
      rulers. (The canvas is measured as it is laid out, not in whole CSS
      px: at a pixel ratio like 1.25 a whole count of rows is no whole
      number of those. And a pixel either way of a whole count is still
      that count, not two rows more with all but a sliver of each cut off.)
      The characters are redrawn when their size in px has changed. */
  function measure() {
    if (gone) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const box = canvas.getBoundingClientRect();
    size = { w: Math.max(1, Math.round((box.width || 1) * dpr)), h: Math.max(1, Math.round((box.height || 1) * dpr)), dpr };
    if (canvas.width !== size.w) canvas.width = size.w;
    if (canvas.height !== size.h) canvas.height = size.h;
    const em = TYPE.size * dpr;
    cell = [Math.max(2, Math.round(em * TYPE.column)), Math.max(2, Math.round(em * TYPE.row))];
    const cols = 2 * Math.ceil((size.w / cell[0] - 1) / 2) + 1;
    const rows = 2 * Math.ceil(((size.h - 1) / cell[1] - 1) / 2) + 1;
    grid = { cols, rows, x: Math.round((size.w - cols * cell[0]) / 2), y: Math.round((size.h - rows * cell[1]) / 2) };
    stale = true;
    if (!broken && !lost) {
      setType(em, dpr);
      if (!cells || cells.cols !== cols || cells.rows !== rows) setCells(cols, rows);
      if (parted) setOwn(dpr);
    }
    arm();
    if (!broken) onLayout(layoutOf());
  }

  /** The grid in CSS px (see layout below). */
  function layoutOf() {
    return {
      cell: [cell[0] / size.dpr, cell[1] / size.dpr],
      origin: [grid.x / size.dpr, (size.h - grid.y - grid.rows * cell[1]) / size.dpr],
      cols: grid.cols,
      rows: grid.rows,
    };
  }

  /** Draws the characters into a strip, lightest first, and ranks them:
      each takes over at the light halfway between its ink and the ink of
      the one before it. They are struck as the theme asks (strikeFor):
      on the dark page bold where a pixel is a whole CSS px, to keep thin
      strokes; on the light page firmed. */
  function setType(em, dpr) {
    const { weight, firm } = strikeFor(look, dpr);
    const key = `${weight} ${firm} ${em}px ${cell} ${typeface}`;
    if (type?.key === key) return;
    if (type) gl.deleteTexture(type.texture);
    type = { ...strip(cell[0], cell[1], em, weight, firm), key };
    stale = true;
  }

  /** RAMP's characters struck side by side on the GPU, lightest first,
      each in a box w × h px, in type of `em` px: { texture, count, steps
      (the light at which each takes over) }. */
  function strip(w, h, em, weight, firm) {
    const board = document.createElement("canvas");
    board.width = w * RAMP.length;
    board.height = h;
    const ctx = board.getContext("2d", { willReadFrequently: true });
    ctx.font = `${weight} ${em}px ${FAMILY}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = "#fff";
    const baseline = Math.round(h / 2 + em * 0.3); // capitals and figures sit in the middle of the cell
    const strike = (character, column) => {
      ctx.save();
      ctx.beginPath();
      ctx.rect(column * w, 0, w, h);
      ctx.clip();
      ctx.fillText(character, column * w + w / 2, baseline);
      ctx.restore();
      if (firm) firmUp(ctx, column * w, 0, w, h, firm);
    };
    const inked = [...RAMP].map((character) => {
      ctx.clearRect(0, 0, w, h);
      strike(character, 0);
      const data = ctx.getImageData(0, 0, w, h).data;
      let sum = 0;
      for (let i = 3; i < data.length; i += 4) sum += data[i];
      return { character, ink: sum };
    }).sort((a, b) => a.ink - b.ink).slice(0, STEPS);
    ctx.clearRect(0, 0, board.width, h);
    inked.forEach(({ character }, column) => strike(character, column));
    const most = inked.at(-1).ink || 1;
    const steps = new Float32Array(STEPS).fill(2); // (beyond the last character: never reached)
    inked.forEach(({ ink: own }, i) => { steps[i] = (i ? (inked[i - 1].ink + own) / 2 : own / 2) / most; });

    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, board);
    plain(gl.NEAREST);
    return { texture, count: inked.length, steps };
  }

  /** The grid and characters of a picture in parts (see OWN): cells of
      its type's size, laid from the page's grid's corner so that the two
      keep step, each
      with a box its character is struck into (the cell, or as much larger
      as the strike asks: by whole pixels either side, so that it stays
      centered on its cell); and two texels a cell for what each is struck
      with (`now`: its colour and light; `set`: which of the picture's
      sets). Rebuilt when any of it has changed. */
  function setOwn(dpr) {
    const spec = slots.find((slot) => slot.parts)?.parts;
    if (!spec) return;
    const em = OWN.size * dpr;
    const w = Math.max(2, Math.round(em * OWN.column)), h = Math.max(2, Math.round(em * OWN.row));
    const strike = Math.min(Math.max(OWN.strike, 1), 2);
    const box = [w + 2 * Math.round((w * (strike - 1)) / 2), h + 2 * Math.round((h * (strike - 1)) / 2)];
    const x = grid.x - Math.ceil(grid.x / w) * w, y = grid.y - Math.ceil(grid.y / h) * h;
    const cols = Math.ceil((size.w - x) / w), rows = Math.ceil((size.h - y) / h);
    const { weight, firm } = OWN.weight ? OWN : strikeFor(look, dpr);
    const key = `${weight} ${firm} ${em * strike}px ${box} ${typeface} ${spec.sets.join("")}`;
    if (own && own.cols === cols && own.rows === rows && own.x === x && own.y === y && own.type.key === key) return;
    const resized = !own || own.cols !== cols || own.rows !== rows;
    const typed = own?.type.key === key ? own.type : { ...cast(spec.sets, box[0], box[1], em * strike, weight, firm), key };
    if (own && typed !== own.type) gl.deleteTexture(own.type.texture);
    let { now, set } = own || {};
    if (resized) {
      for (const old of own ? [own.now, own.set] : []) {
        gl.deleteTexture(old.texture);
        gl.deleteFramebuffer(old.framebuffer);
      }
      const target = () => {
        const made = { texture: gl.createTexture(), framebuffer: gl.createFramebuffer() };
        gl.bindTexture(gl.TEXTURE_2D, made.texture);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, cols, rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        plain(gl.NEAREST);
        gl.bindFramebuffer(gl.FRAMEBUFFER, made.framebuffer);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, made.texture, 0);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        return made;
      };
      now = target();
      set = target();
    }
    own = { cols, rows, cell: [w, h], x, y, box, now, set, type: typed, steps: new Float32Array(OWN.each).map((_, i) => spec.steps[i] ?? 2) };
    stale = true;
  }

  /** A picture's own sets of characters struck side by side on the GPU,
      set after set in the order given, OWN.each to a set (a shorter set's
      last character stands for the rest), each in a box w x h px, in type
      of `em` px: { texture, count }. */
  function cast(sets, w, h, em, weight, firm) {
    const characters = sets.flatMap((set) => {
      const row = [...set].slice(0, OWN.each);
      while (row.length < OWN.each) row.push(row.at(-1) || " ");
      return row;
    });
    const board = document.createElement("canvas");
    board.width = w * characters.length;
    board.height = h;
    const ctx = board.getContext("2d", { willReadFrequently: !!firm });
    ctx.font = `${weight} ${em}px ${FAMILY}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = "#fff";
    const baseline = Math.round(h / 2 + em * 0.3); // (as the page's characters sit: see strip)
    characters.forEach((character, column) => {
      ctx.save();
      ctx.beginPath();
      ctx.rect(column * w, 0, w, h);
      ctx.clip();
      ctx.fillText(character, column * w + w / 2, baseline);
      ctx.restore();
    });
    if (firm) firmUp(ctx, 0, 0, board.width, h, firm); // (each kept to its own box, so all at once)
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, board);
    plain(gl.NEAREST);
    return { texture, count: characters.length };
  }

  /** The cells' light, packed (see HEAD): `now` the light last typed and
      `then` the frame before's, which swap each frame (the light pass
      writes one from the other); `before`, the light when the picture was
      last re-typed; `order`, when each cell turns over in a change (and
      its turn as points thin out); `way`, how far each has made way for
      the page's words (kept up by part). */
  function setCells(cols, rows) {
    disposeCells();
    const texture = (data = null) => {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, cols, rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
      plain(gl.NEAREST);
      return t;
    };
    const target = () => {
      const t = texture();
      const framebuffer = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      return { texture: t, framebuffer };
    };
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); // (the order is laid out as GL holds it)
    const order = texture(turnOrder(cols, rows));
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    cells = { now: target(), then: target(), before: texture(), order, way: texture(new Uint8Array(cols * rows * 4)), cols, rows };
    history = false;
    unlit = true;
    retyping = null;
    // What made way on the old grid means nothing on this one (the page
    // says afresh: setWay); on the same grid, built again, it stands, and
    // so does where the picture gathers (the texel's second byte).
    const same = way?.goal.length === cols * rows;
    const kept = same ? way.goal : new Uint8Array(cols * rows);
    const data = new Uint8Array(cols * rows * 4).fill(255);
    for (let i = 0; i < cols * rows; i++) data[i * 4 + 1] = same ? way.data[i * 4 + 1] : 0;
    way = { goal: kept, now: new Float32Array(cols * rows), data, live: new Int32Array(cols * rows), count: 0, moving: false, at: 0 };
    part(0, true);
  }

  /** Moves the cells that make way toward where the page wants them, each
      at its own pace (giving way fast, coming back slowly: WAY_RATE), and
      hands the result to the GPU; `jump` takes them there at once. Only
      the cells still on their way are gone over (`live`, listed by setWay).
      Returns whether any moved. */
  function part(now, jump = false) {
    if (!way || !cells || (!way.moving && !jump)) return false;
    const dt = way.at ? Math.min(Math.max((now - way.at) / 1000, 0), 0.1) : 1 / 60;
    way.at = now;
    const open = 1 - Math.exp(-WAY_RATE.open * dt), close = 1 - Math.exp(-WAY_RATE.close * dt);
    const { goal, now: held, data, live } = way;
    let left = 0;
    if (jump) {
      for (let i = 0; i < held.length; i++) {
        held[i] = goal[i] / 255;
        data[i * 4] = goal[i];
      }
    } else {
      for (let k = 0; k < way.count; k++) {
        const i = live[k];
        const to = goal[i] / 255;
        const gap = to - held[i];
        if (Math.abs(gap) < 0.004) held[i] = to;
        else {
          held[i] += gap * (gap > 0 ? open : close);
          live[left++] = i;
        }
        data[i * 4] = Math.round(held[i] * 255);
      }
    }
    way.count = left;
    way.moving = left > 0;
    if (!way.moving) way.at = 0;
    gl.bindTexture(gl.TEXTURE_2D, cells.way);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, cells.cols, cells.rows, gl.RGBA, gl.UNSIGNED_BYTE, data);
    return true;
  }

  function disposeCells() {
    if (!cells) return;
    for (const { texture, framebuffer } of [cells.now, cells.then]) {
      gl.deleteTexture(texture);
      gl.deleteFramebuffer(framebuffer);
    }
    gl.deleteTexture(cells.before);
    gl.deleteTexture(cells.order);
    gl.deleteTexture(cells.way);
    cells = null;
  }

  /** The bound texture, as any size may be in WebGL 1: no mipmaps, clamped. */
  function plain(filter) {
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }

  /* --- GL resources, rebuilt if the context is lost and restored. */

  function init() {
    // (An extension is the context's: a context given back has to be asked again.)
    parallel = gl.getExtension("KHR_parallel_shader_compile");
    programs = { light: build(lightPass(false), UNITS.light), typed: build(typedPass(false), UNITS.typed), linked: false };
    parted = null;
    corners = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, corners);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.disable(gl.BLEND);
    // Pictures and characters arrive the way GL holds them: bottom row
    // first, color already scaled by alpha.
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    blank = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, blank);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    plain(gl.NEAREST);
    type = cells = own = null;
    for (const slot of slots) {
      slot.texture = null;
      slot.w = slot.h = 0;
    }
    if (slots.some((slot) => slot.parts)) forParts();
  }

  /** Starts building what types a picture in parts: the programs that
      take the two others' place while one is in view, and (with the grid
      laid out) its own grid and characters. Not until a background says
      its picture is one (see source), which it does well before that
      picture shows; a visitor who never chooses it is spared all of it. */
  function forParts() {
    if (!gl || broken || lost || gone) return;
    if (!parted) parted = { light: build(lightPass(true), UNITS.light), ink: build(ownPass(false), UNITS.own), set: build(ownPass(true), UNITS.own), typed: build(typedPass(true), UNITS.typed), linked: false };
    if (cells) setOwn(size.dpr);
  }

  /** Starts compiling and linking a program (off the main thread where the
      browser can: KHR_parallel_shader_compile), whose samplers read from
      `units` (see UNITS). */
  function build(fragment, units) {
    const program = gl.createProgram();
    const shaders = [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, fragment]].map(([kind, source]) => {
      const shader = gl.createShader(kind);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      return shader;
    });
    gl.bindAttribLocation(program, 0, "corner");
    gl.linkProgram(program);
    return { program, shaders, units, uniforms: null };
  }

  /** True once a set of programs has linked (throws with the compiler's
      log if one can't); their uniform locations are then looked up, and
      their samplers given their units. */
  function linked(set = programs) {
    if (set.linked) return true;
    const all = Object.values(set).filter((built) => built?.program);
    if (parallel && !all.every(({ program }) => gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR))) return false;
    for (const built of all) {
      if (!gl.getProgramParameter(built.program, gl.LINK_STATUS)) {
        throw new Error(built.shaders.map((s) => gl.getShaderInfoLog(s)).join("\n") + gl.getProgramInfoLog(built.program));
      }
      built.uniforms = {};
      for (let i = gl.getProgramParameter(built.program, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) {
        const { name } = gl.getActiveUniform(built.program, i);
        built.uniforms[name.replace(/\[0\]$/, "")] = gl.getUniformLocation(built.program, name);
      }
      gl.useProgram(built.program);
      for (const name in built.units) {
        if (built.uniforms[name]) gl.uniform1i(built.uniforms[name], built.units[name]);
      }
    }
    return (set.linked = true);
  }

  function use(built) {
    gl.useProgram(built.program);
    return built.uniforms;
  }

  /** Binds a texture to a texture unit (one a sampler reads: see UNITS). */
  function bind(unit, texture) {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, texture);
  }

  /* --- Drawing. */

  /** Takes a picture in, the moment its background has drawn it (the
      canvas holds it only until the frame is shown), with the opacity the
      view asks of it. */
  function upload(slot, opacity) {
    if (broken || lost || gone) return;
    slot.opacity = Math.min(Math.max(Number(opacity) || 0, 0), 1);
    const picture = slot.canvas;
    if (!picture?.width || !picture.height) return;
    if (!slot.texture) {
      slot.texture = gl.createTexture();
      slot.w = slot.h = 0;
    }
    gl.bindTexture(gl.TEXTURE_2D, slot.texture);
    // (A picture in parts is numbers: it comes in as it is, texel for texel.)
    if (slot.parts) gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    if (slot.w !== picture.width || slot.h !== picture.height) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture);
      plain(slot.parts ? gl.NEAREST : gl.LINEAR);
      slot.w = picture.width;
      slot.h = picture.height;
    } else {
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, picture);
    }
    if (slot.parts) gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    slot.fresh = true;
    if (!framing) {
      stale = true;
      arm();
    }
  }

  /** Types the screen if anything in view has changed: a picture, how
      strongly one shows, or the screen itself. */
  function compose(now) {
    if (!type || !cells) return;
    if (!linked()) {
      stale = true; // look again next frame
      return;
    }
    // (Deadlines on performance.now(), as they are set outside frames;
    // a frame's own time only measures how long since the last.)
    const clock = performance.now();
    const retyped = retyping ? Math.min(Math.max((clock - retyping.start) / retyping.duration, 0), 1) : 1;
    let changed = stale || glide(now) || !!retyping;
    if (part(now)) changed = true;
    if (attend(now)) changed = true;
    if (retyped >= 1) retyping = null;
    const shown = slots.map((slot) => {
      const strength = slot.texture ? Math.min(Math.max(Number(slot.shown()) || 0, 0), 1) : 0;
      if (strength !== slot.last || (slot.fresh && strength > 0)) changed = true;
      slot.fresh = false;
      return strength;
    });
    // After a change the cells go on following their light a moment longer.
    if (changed) settleUntil = clock + 5000 * FOLLOW;
    else if (clock >= settleUntil) return;
    const showing = slots.map((slot, i) => ({ slot, shown: shown[i], opacity: slot.opacity }))
      .filter(({ shown: strength }) => strength > 0.0005)
      .sort((a, b) => a.slot.order - b.slot.order);
    // (Not while a picture in parts is all there is and the cells hold no
    // light: none is followed then, and with nothing changed the frame
    // would come out as the last one did. Only its time is kept.)
    if (!changed && unlit && showing.length === 1 && showing[0].slot.parts && own && parted?.linked) {
      lastTyped = now;
      return;
    }
    stale = false;
    slots.forEach((slot, i) => (slot.last = shown[i]));
    // How far each cell's light follows the pictures this frame: at once
    // with no light typed before it, or after a pause.
    const since = Math.min(Math.max(now - lastTyped, 0), 100);
    const follow = history && lastTyped && !still ? 1 - Math.exp(-since / (1000 * FOLLOW)) : 1;
    lastTyped = now;
    // A picture in parts is typed once what types it is built (see
    // forParts): if that is not quite there as it starts to show, the
    // others go on without it for those few frames.
    let parts = showing.find(({ slot }) => slot.parts) || null;
    if (parts && !(parted && own && linked(parted))) {
      parts = null;
      stale = true;
    }
    draw(showing.filter(({ slot }) => !slot.parts).slice(0, PICTURES), parts, follow, retyped);
    history = true;
    arrive();
  }

  /** Moves the contrast toward its goal (exponentially, as the
      backgrounds' framings move); returns whether it moved. */
  function glide(now) {
    const dt = contrast.at ? Math.min(Math.max((now - contrast.at) / 1000, 0), 0.1) : 0;
    contrast.at = now;
    if (contrast.now === contrast.goal) return false;
    const share = 1 - Math.exp(-CONTRAST_RATE * EASE * dt);
    contrast.lead += (contrast.goal - contrast.lead) * share;
    contrast.now += (contrast.lead - contrast.now) * share;
    if (Math.abs(contrast.goal - contrast.now) < 0.002 && Math.abs(contrast.goal - contrast.lead) < 0.002) contrast.now = contrast.lead = contrast.goal;
    return true;
  }

  /** Moves the pointer the picture gathers about (see GATHER) toward where
      the page says it is, at the pace the field's own lift keeps; returns
      whether it is there at all. */
  function attend(now) {
    const dt = near.at ? Math.min(Math.max((now - near.at) / 1000, 0), 0.1) : 0;
    near.at = now;
    if (!near.strength && !near.target) return false;
    const step = 1 - Math.exp(-GATHER.follow * dt), rise = 1 - Math.exp(-GATHER.rise * dt);
    near.x += (near.tx - near.x) * step;
    near.y += (near.ty - near.y) * step;
    near.strength += (near.target - near.strength) * rise;
    if (Math.abs(near.target - near.strength) < 0.002) near.strength = near.target;
    return true;
  }

  /** Types the pictures in view: `showing`, those struck in the theme's
      ink (PICTURES at the most), and `parts`, a picture in parts, if one
      is. */
  function draw(showing, parts, follow, retyped) {
    const set = parts ? parted : programs;
    if (showing.length) unlit = false;
    let u = use(set.light);
    const shown = [0, 0, 0];
    // The views' opacity: of the pictures in view, as strongly as each shows.
    const all = parts ? [...showing, parts].sort((a, b) => a.slot.order - b.slot.order) : showing;
    const weight = all.reduce((sum, { shown: s }) => sum + s, 0);
    const opacity = weight ? all.reduce((sum, { shown: s, opacity: o }) => sum + s * o, 0) / weight : 1;
    for (let i = 0; i < PICTURES; i++) {
      bind(UNITS.light[`uPicture${i}`], showing[i]?.slot.texture || blank);
      const [gain = 1, curve = 1, peak = 0, spread = 1] = showing[i]?.slot.tone || [];
      gl.uniform4f(u[`uTone${i}`], gain, curve, peak, spread);
      // As shares of the whole: when a change is overtaken the fades can
      // add up to less than one for a moment, which would leave the cells
      // that turn over last empty (see lightPass).
      shown[i] = weight ? (showing[i]?.shown || 0) / weight : 0;
    }
    if (parts) {
      // With a picture in parts among them, each one's share of the order
      // is handed over as where it starts and ends (that picture's own
      // lies between two of those, and is typed by its own passes).
      let total = 0;
      for (const picture of all) {
        picture.from = total;
        total += weight ? picture.shown / weight : 0;
        picture.to = total;
      }
      gl.uniform3fv(u.uFrom, [0, 1, 2].map((i) => showing[i]?.from ?? 0));
      gl.uniform3fv(u.uTo, [0, 1, 2].map((i) => showing[i]?.to ?? 0));
    } else gl.uniform3fv(u.uShown, shown);
    bind(UNITS.light.uOrder, cells.order);
    bind(UNITS.light.uBefore, cells.before);
    bind(UNITS.light.uPrevious, cells.now.texture);
    gl.uniform1f(u.uRetype, retyped);
    gl.uniform1f(u.uFollow, follow);
    gl.uniform2f(u.uGrid, grid.cols, grid.rows);
    gl.uniform2f(u.uCell, cell[0], cell[1]);
    gl.uniform2f(u.uOrigin, grid.x, grid.y);
    gl.uniform2f(u.uCanvas, size.w, size.h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, cells.then.framebuffer);
    gl.viewport(0, 0, grid.cols, grid.rows);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    [cells.now, cells.then] = [cells.then, cells.now];

    // A picture in parts in view is typed in its own cells (see ownPass),
    // over its share of the switch's order: which set each is struck
    // from, then its colour and light.
    const span = parts ? [parts.from, parts.to] : [0, 0];
    if (parts) {
      const [gain = 1, curve = 1, peak = 0] = parts.slot.tone || [];
      for (const [built, target] of [[set.set, own.set], [set.ink, own.now]]) {
        u = use(built);
        bind(UNITS.own.uPicture, parts.slot.texture);
        bind(UNITS.own.uOrder, cells.order);
        bind(UNITS.own.uWay, cells.way);
        gl.uniform2fv(u.uSpan, span);
        gl.uniform2f(u.uOwnGrid, own.cols, own.rows);
        gl.uniform2f(u.uOwnCell, own.cell[0], own.cell[1]);
        gl.uniform2f(u.uOwnOrigin, own.x, own.y);
        gl.uniform3f(u.uTone, gain, curve, peak);
        gl.uniform3fv(u.uInk, ink);
        gl.uniform1f(u.uContrast, contrast.now);
        gl.uniform4f(u.uNear, near.x * size.dpr, size.h - near.y * size.dpr, near.strength, GATHER.reach * size.dpr);
        gl.uniform4f(u.uSettle, SETTLE.bottom[0] * grid.rows, SETTLE.top[0] * grid.rows, SETTLE.bottom[1], SETTLE.top[1]);
        gl.uniform2f(u.uGrid, grid.cols, grid.rows);
        gl.uniform2f(u.uCell, cell[0], cell[1]);
        gl.uniform2f(u.uOrigin, grid.x, grid.y);
        gl.uniform2f(u.uCanvas, size.w, size.h);
        gl.bindFramebuffer(gl.FRAMEBUFFER, target.framebuffer);
        gl.viewport(0, 0, own.cols, own.rows);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
    }

    u = use(set.typed);
    bind(UNITS.typed.uLight, cells.now.texture);
    bind(UNITS.typed.uType, type.texture);
    gl.uniform1f(u.uCount, type.count);
    gl.uniform1fv(u.uSteps, type.steps);
    gl.uniform3fv(u.uInk, ink);
    gl.uniform1f(u.uFaintest, STRIKE[look].faintest);
    gl.uniform1f(u.uOpacity, opacity);
    gl.uniform1f(u.uContrast, contrast.now);
    bind(UNITS.typed.uOrder, cells.order);
    bind(UNITS.typed.uWay, cells.way);
    if (parts) {
      // (Its own characters, struck over the page's.)
      bind(UNITS.typed.uOwn, own.now.texture);
      bind(UNITS.typed.uOwnSet, own.set.texture);
      bind(UNITS.typed.uOwnType, own.type.texture);
      gl.uniform2fv(u.uSpan, span);
      gl.uniform1f(u.uOwnCount, own.type.count);
      gl.uniform1fv(u.uOwnSteps, own.steps);
      gl.uniform2f(u.uOwnGrid, own.cols, own.rows);
      gl.uniform2f(u.uOwnCell, own.cell[0], own.cell[1]);
      gl.uniform2f(u.uOwnOrigin, own.x, own.y);
      gl.uniform2f(u.uOwnBox, own.box[0], own.box[1]);
    }
    gl.uniform4f(u.uNear, near.x * size.dpr, size.h - near.y * size.dpr, near.strength, GATHER.reach * size.dpr);
    gl.uniform3f(u.uThin, THIN.from, THIN.to, THIN.soft);
    gl.uniform4f(u.uSettle, SETTLE.bottom[0] * grid.rows, SETTLE.top[0] * grid.rows, SETTLE.bottom[1], SETTLE.top[1]);
    gl.uniform2f(u.uGrid, grid.cols, grid.rows);
    gl.uniform2f(u.uCell, cell[0], cell[1]);
    gl.uniform2f(u.uOrigin, grid.x, grid.y);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, size.w, size.h);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function release() {
    if (!gl || gl.isContextLost()) return;
    for (const built of [programs, parted].flatMap((set) => Object.values(set || {})).filter((built) => built?.program)) {
      for (const shader of built.shaders) gl.deleteShader(shader);
      gl.deleteProgram(built.program);
    }
    for (const texture of [blank, type?.texture, own?.type.texture, own?.now.texture, own?.set.texture, ...slots.map((slot) => slot.texture)]) {
      if (texture) gl.deleteTexture(texture);
    }
    for (const target of own ? [own.now, own.set] : []) gl.deleteFramebuffer(target.framebuffer);
    disposeCells();
    if (corners) gl.deleteBuffer(corners);
  }

  const listening = new AbortController();
  const observer = new ResizeObserver(() => {
    try { measure(); } catch (error) { failed(error); }
  });
  if (gl) {
    canvas.addEventListener("webglcontextlost", (event) => {
      event.preventDefault();
      lost = true;
    }, { signal: listening.signal });
    canvas.addEventListener("webglcontextrestored", () => {
      if (gone || broken) return;
      lost = false;
      try {
        init();
        measure();
        onRestore();
      } catch (error) { failed(error); }
    }, { signal: listening.signal });
    try {
      init();
      measure();
      observer.observe(canvas);
    } catch (error) { failed(error); }
    // The characters are drawn again once the page's own face has loaded
    // (until then, in whatever the browser has).
    Promise.all([400, 700].map((weight) => document.fonts.load(`${weight} ${TYPE.size}px ${FAMILY}`))).then(() => {
      typeface = "loaded";
      if (!broken && !lost) measure();
    }, () => {});
  } else {
    arrive();
  }

  return {
    canvas,
    ready,

    /** Whether the screen can type (it has WebGL, and nothing has failed). */
    get working() { return !broken && !gone; },

    /** The grid, for a background to fit its picture to: a cell's size and
        the first cell's top-left corner (≤ 0), in CSS px from the canvas's
        top-left, and how many cells there are each way (odd: one column
        and one row run through the middle). */
    get layout() { return layoutOf(); },

    /** A place on the screen for one background's picture. `shown()` tells
        how strongly it shows just now (0–1); `order` is its place in the
        switch, which sets the way a change between two runs (see lightPass).
        Returns
          frames          what the background draws by, in place of the
                          browser's: request(callback) → id, cancel(id),
                          and drawn(opacity), which it calls as soon as it
                          has drawn a frame: its picture whole, to be
                          struck as faintly as the view's `opacity` asks
          attach(canvas, tone, { parts })  the canvas it draws on, once
                          there is one, and its tone, [gain, curve, peak,
                          spread]: a cell's light is (its alpha × gain) ^
                          curve, its alpha being the picture's mean over
                          the cell, or with `peak` (0–1) toward the
                          brightest spot in it; `spread` (0–1, 1 if left
                          out) is how far across the cell it is read, 0 for
                          its center alone (a picture already made one
                          light to a cell). With `parts` ({ sets, steps })
                          the picture is one in parts, typed as one (see
                          PARTS, OWN): `sets`, its own sets of characters,
                          in the order one has a cell over another;
                          `steps`, the light at which each character of a
                          set takes over; its tone is then gain, curve and
                          peak of a part's light in a cell. (One picture
                          in parts shows at a time.)
          release()       gives the place up */
    source(shown, order = 0) {
      const slot = { canvas: null, texture: null, w: 0, h: 0, fresh: false, last: 0, opacity: 1, tone: [1, 1, 0, 1], parts: null, shown, order };
      slots.push(slot);
      return {
        frames: {
          request(callback) {
            const id = ++asked;
            waiting.set(id, callback);
            arm();
            return id;
          },
          cancel(id) { waiting.delete(id); },
          drawn(opacity = 1) { upload(slot, opacity); },
        },
        attach(picture, tone = [1, 1, 0, 1], { parts = null } = {}) {
          slot.canvas = picture;
          slot.tone = tone;
          slot.parts = parts;
          if (parts) {
            try { forParts(); } catch (error) { failed(error); }
          }
        },
        release() {
          const at = slots.indexOf(slot);
          if (at < 0) return;
          slots.splice(at, 1);
          if (slot.texture && gl && !gl.isContextLost()) gl.deleteTexture(slot.texture);
          slot.texture = slot.canvas = null;
          stale = true;
          arm();
        },
      };
    },

    /** Turns the screen over, cell by cell in the order of a change, from
        what it shows now to whatever comes next, over `ms`: for a picture
        that changes at once (a background taking a project's signature,
        see set in js/background.js). */
    retype(ms) {
      if (broken || lost || gone || !cells || !history || !(ms > 0)) return;
      try {
        gl.bindFramebuffer(gl.FRAMEBUFFER, cells.now.framebuffer);
        gl.bindTexture(gl.TEXTURE_2D, cells.before);
        gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, cells.cols, cells.rows);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      } catch (error) {
        return failed(error);
      }
      retyping = { start: performance.now(), duration: ms };
      stale = true;
      arm();
    },

    /** The view's contrast (1: as the pictures are; see typedPass): glides
        there, or with `settle` goes straight there. */
    setContrast(value, { settle = false } = {}) {
      if (!(value > 0)) return;
      if (value !== contrast.goal) contrast.at = 0; // (time from the next frame, not the last one typed)
      contrast.goal = value;
      if (settle) contrast.now = contrast.lead = value;
      stale = true;
      arm();
    },

    /** Has the cells make way for the page's words: `goal` is how far
        each should (0–255), a byte per cell, the top row first (or null:
        none). They get there by degrees (see WAY_RATE), or at once with
        `settle`. `gather`, a byte per cell likewise, marks the cells
        whose words the picture gathers at where the pointer is (see
        GATHER); a cell keeps its mark while it makes way and on its way
        back, so that nothing changes at a stroke as its words go. A goal
        for another grid than the one laid out is left (the page says
        again once it has the new layout). */
    setWay(goal, { settle = false, gather = null } = {}) {
      if (broken || lost || gone || !way) return;
      if (goal && goal.length !== way.goal.length) return;
      const jump = settle || still;
      if (goal) way.goal.set(goal);
      else way.goal.fill(0);
      // Update the gathering marks and find the moving cells in one pass.
      // Compare at the precision of way.now so settled edges stay asleep.
      let count = 0, changed = false;
      for (let i = 0; i < way.goal.length; i++) {
        const amount = way.goal[i];
        if (amount) {
          const mark = gather?.[i] ? 255 : 0;
          if (way.data[i * 4 + 1] !== mark) changed = true;
          way.data[i * 4 + 1] = mark;
        }
        if (!jump && Math.fround(amount / 255) !== way.now[i]) way.live[count++] = i;
      }
      if (jump) {
        try { part(0, true); } catch (error) { return failed(error); }
      } else {
        way.count = count;
        way.moving = count > 0 || changed;
      }
      stale = true;
      arm();
    },

    /** The pointer, for the picture to gather about (see GATHER): where
        it is on the canvas (CSS px from its top-left corner), and whether
        it is on the band at all (if not, where it was is kept, and the
        gathering there dies away). Not with reduced motion: nothing
        lifts then. */
    setPointer(x, y, active) {
      const target = active && !still ? 1 : 0;
      if (target) {
        if (!near.target) { near.x = x; near.y = y; } // (as the field's lift: it rises where the pointer comes on)
        near.tx = x;
        near.ty = y;
      }
      near.target = target;
      arm();
    },

    /** Types the screen again, and keeps typing every frame for `ms` (a
        change of background runs that long). */
    refresh(ms = 0) {
      busyUntil = Math.max(busyUntil, performance.now() + ms);
      stale = true;
      arm();
    },

    /** The theme's ink, and its way of striking the characters (see
        STRIKE). The screen is typed again at once, in this task, so that
        it changes on the frame the page's colors do. */
    setTheme(name) {
      ink = INK[name] || INK.dark;
      look = STRIKE[name] ? name : "dark";
      stale = true;
      if (!broken && !lost && type) {
        try {
          setType(TYPE.size * size.dpr, size.dpr);
          if (parted) setOwn(size.dpr);
          compose(performance.now());
        } catch (error) {
          return failed(error);
        }
      }
      arm();
    },

    /** Stops for good: the loop, the observer and listeners end, and the
        GPU resources and the WebGL context are released. */
    destroy() {
      if (gone) return;
      gone = true;
      cancelAnimationFrame(raf);
      waiting.clear();
      observer.disconnect();
      listening.abort();
      try { release(); }
      finally {
        try { gl?.getExtension("WEBGL_lose_context")?.loseContext(); }
        finally { arrive(); }
      }
    },
  };
}
