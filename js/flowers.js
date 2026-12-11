/* ==========================================================================
   Flower Field — a meadow at night, and a camera that drifts over it,
   looking down into it. Every flower is a thing of its own, rooted at its
   own spot: a stem that curves, leaves, and a bloom modelled after one in
   the photograph the field is drawn from (thirteen kinds, from a cosmos
   as wide as a hand to a cushion of florets on the ground; see SPECIES).
   They stand in clusters, each of a company of kinds, with open ground
   between (see COMPANIES). Near ones pass quickly and far ones slowly,
   and a near one stands in front of what is behind it, because they are
   where they are. (The photograph itself is no part of the site: see
   README.)

   The pointer turns the camera a little about the middle of the meadow
   (see STEER), and under it flowers come up at once: each from the soil,
   rooted where it sprouted. A pointer that passes leaves a light trail of
   them; one that lingers, more; one that stays, a patch that fills out
   in waves (see GROW). A press sends a band of wind
   through the flowers about its spot, from the far side of them to the
   near (see GUST).

   One of the band's backgrounds (js/background.js). Its picture is not
   ink on nothing, like the others': it is a picture in parts (js/ascii.js
   types it), each texel saying what is there (a stem, a leaf, a petal, a
   bloom's heart), in the colour it is to be struck in and with the set of
   characters it is to be struck from (see SETS). The colours are the
   photograph's (see TINT). In Mono it is a picture in grays of its own,
   under a light of its own that comes from one side (see MONO).
   ========================================================================== */

import { FULLSCREEN, createStage, createPrograms, createGlide } from "./stage.js";

const NEAR = 0.06;
const FAR = 90;

/* The sets of characters the picture's parts are struck from, four to a
   set, lightest first: a part is struck with the one its light asks for,
   so a bloom far off or half hidden is a point or a small mark and one
   close by a heavy figure (js/ascii.js, PARTS). Strokes follow the way a
   thing runs on the screen (a stem that leans is / or \, a petal that
   points sideways - ), so a bloom is put together from characters of its
   own: a daisy's rays about an eye, a cosmos's broad petals, a clock's
   seeds, a star's points. Where two parts meet in one character's cell,
   the one later in this list has it. */
const SETS = [
  ["mist",   ".:-~"],
  ["ground", ".,:;"],
  ["leafL",  ".`({"],
  ["leafR",  ".,)}"],
  ["leafU",  ".'vY"],
  ["leafF",  ".-~="],
  ["stemV",  ".:!|"],
  ["stemR",  ".,//"],
  ["stemL",  ".`\\\\"],
  ["stemF",  "._-="],
  ["fluff",  ".:+*"],
  ["wisp",   ".'~\""],
  ["broad",  ".oO0"],
  ["zig",    ".wWM"],
  ["rayV",   ".'!|"],
  ["rayR",   ".,//"],
  ["rayL",   ".`\\\\"],
  ["rayF",   ".-=="],
  ["cross",  ".+x*"],
  ["starU",  ".'^^"],
  ["starD",  ".,vv"],
  ["starL",  ".-<<"],
  ["starR",  ".->>"],
  ["button", ".o0@"],
  ["pom",    ".o8&"],
  ["eye",    ".*o@"],
  ["tuft",   ".:%#"],
  ["speck",  ".'+*"],
];
const SET = Object.fromEntries(SETS.map(([name], i) => [name, i + 1])); // (0: nothing there)

/** What the typed screen needs to type this picture (see source in
    js/ascii.js): its sets of characters, and the light at which each
    character of a set takes over from the one before. */
export const PARTS = { sets: SETS.map(([, characters]) => characters), steps: [0.1, 0.3, 0.52, 0.76] };

/* The colours, read from the photograph (a petal in the light and one in
   shade, a heart, a stem, a leaf, the mist: each the mean of a small
   patch of it). A colour here is one of those as a character is struck
   in it: its hue kept, its lightest channel set to `most` (a thin stroke
   on the dark page has to be lighter than a painted patch to read as the
   same colour), and a little more of its colour, which thin strokes
   lose. */
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
function struck(h, most, vivid = 1.35) {
  const c = hex(h);
  const top = Math.max(...c);
  const k = c.map((v) => (v / top) * most);
  const y = 0.2126 * k[0] + 0.7152 * k[1] + 0.0722 * k[2];
  return k.map((v) => Math.min(Math.max(y + (v - y) * vivid, 0), 1));
}
const TINT = {
  // petals in the light and in shade, the heart in the light and in shade, by species:
  // cosmos, ox-eye, spray, clock, plume, spider, aster, star, anemone, marigold, button, umbel, mound
  petal: [struck("#d9dbc5", 0.98), struck("#cfd2b9", 0.97), struck("#d6dfbc", 0.97), struck("#a4a995", 0.9), struck("#8f957a", 0.92), struck("#c09a6f", 0.96, 1.7), struck("#b17b68", 0.96, 1.9),
    struck("#e6e7bc", 0.98), struck("#65776a", 0.93, 1.3), struck("#e5a719", 0.98), struck("#d19718", 0.97), struck("#9a766f", 0.95, 2.4), struck("#d5ce9a", 0.95)],
  shade: [struck("#63694c", 0.5), struck("#677463", 0.5), struck("#696a4a", 0.5), struck("#545549", 0.45), struck("#4c5343", 0.46), struck("#896236", 0.6, 1.7), struck("#865545", 0.58, 1.9),
    struck("#b4b074", 0.6), struck("#475a4b", 0.5, 1.3), struck("#895e15", 0.62), struck("#a36d0e", 0.62), struck("#73524d", 0.6, 2.4), struck("#95905d", 0.55)],
  heart: [struck("#c59d39", 0.95), struck("#79470b", 0.95, 1.2), struck("#c9b14f", 0.95), struck("#5f5a38", 0.55), struck("#808162", 0.62), struck("#b98241", 0.92, 1.6), struck("#dacd90", 0.94),
    struck("#a7ad3e", 0.86), struck("#a7ad3e", 0.82), struck("#af7712", 0.92, 1.2), struck("#926628", 0.9), struck("#957b62", 0.8, 2.2), struck("#95905d", 0.8)],
  deep:  [struck("#7b612b", 0.55), struck("#4b2d06", 0.55, 1.2), struck("#734e0b", 0.55), struck("#2b2919", 0.3), struck("#3f3824", 0.36), struck("#6b4315", 0.55), struck("#b09224", 0.55),
    struck("#525d1a", 0.5), struck("#525d1a", 0.48), struck("#633806", 0.55, 1.2), struck("#5f3807", 0.5), struck("#5b493d", 0.5, 2), struck("#465123", 0.5)],
  // Some of a kind are of another colour (SPECIES' `vary` says how many): a cosmos blush pink, a plume and a
  // clock warmer, a spider rust, an aster orange, an anemone cream, a marigold deeper, an umbel cream. In the
  // light, and in shade.
  other: [struck("#d0c2ab", 0.97, 2.4), struck("#cfd2b9", 0.97), struck("#d6dfbc", 0.97), struck("#959177", 0.9, 1.6), struck("#959177", 0.92, 1.8), struck("#b0782d", 0.92, 1.5), struck("#c1996b", 0.95, 1.9),
    struck("#e6e7bc", 0.98), struck("#d9dbc5", 0.97), struck("#af7712", 0.95, 1.3), struck("#d19718", 0.97), struck("#d5ce9a", 0.95), struck("#d5ce9a", 0.95)],
  otherShade: [struck("#ae9e86", 0.56, 2.2), struck("#677463", 0.5), struck("#696a4a", 0.5), struck("#5e5748", 0.46, 1.6), struck("#5e5748", 0.48, 1.8), struck("#604820", 0.56, 1.5), struck("#98693d", 0.58, 1.9),
    struck("#b4b074", 0.6), struck("#63694c", 0.5), struck("#7e520d", 0.6, 1.3), struck("#a36d0e", 0.62), struck("#95905d", 0.56), struck("#95905d", 0.55)],
  stem: [struck("#494a28", 0.66), struck("#263c22", 0.4)],            // in the light, in shade
  leaf: [struck("#465418", 0.58), struck("#263c22", 0.34)],
  frond: struck("#ac732c", 0.62, 1.5),                                  // the orange fronds
  fresh: struck("#9ca274", 0.9),                                        // new growth: the moss where the light is on it
  ground: [struck("#535c36", 0.44), struck("#1c2a16", 0.26)],
  mist: [struck("#376c60", 0.52), struck("#174747", 0.36)],             // at its glow, and away from it
  speck: struck("#daddd0", 0.96),
};

/* The flowers, each after blooms of the photograph, and each told from the
   others by more than its colour: what its bloom is put together from,
   how large it is and which way it faces, what its middle is, how high it
   stands and where its leaves are.

   cosmos    the large white blooms left and right (one in four blush
             pink): eight broad petals in a shallow bowl, typed 0 with
             strokes where they meet, about a small tuft #; it nods on a
             tall bare stem that arcs, and is as often seen from the side
             or from behind as from in front; two long thread leaves
   ox-eye    the daisies with the large orange discs, at the right:
             thirteen straps, flat, typed as full strokes about a disc of
             @ a third of its width; it faces the light; a straight stem
             with leaves all the way up it
   spray     the sprays of small daisies in the middle: heads of two or
             three characters, + and x about a yellow eye, several to a
             plant on thin stems that spread from one root
   clock     the dandelion heads gone to seed: a round ball of seeds
             . : + *, seen through, on a straight leafless stem over a
             rosette of leaves flat on the ground; one in four warmer
   plume     the feathery heads low in the middle: a soft cloud, wider
             than it is high and wider than a clock, of marks ' ~ " seen
             through; a frond or two at its foot; three in ten warmer
   spider    the orange flowers of thin rays: eleven hairs of unequal
             length bent back past flat, with gaps between them and
             hardly a middle; rust fronds at its foot; three in ten rust
   aster     the small flower striped rose among them, and the orange
             one above it: sixteen thin rays typed * about a pale eye;
             rose, one in three orange
   star      the pointed white flower: nine points, ^ v < > and slanting
             strokes, about a yellow-green eye; low
   anemone   the pale flowers at the very bottom: seven broad pointed
             petals typed w W M about a yellow-green eye; sage white,
             three in ten cream; low, over broad leaves
   marigold  the yellow pompons near the ground: a dome of 8 & with a
             short fringe of o about it; two in five deeper orange
   button    the smallest yellow heads: a dome o 0 @ of a few characters
   umbel     the rose head at the top left: a flat plate of florets % #,
             with gaps between them, on a tall stem; one in three cream
   mound     the low white clusters in the moss: a cushion of florets
             ' + * on the ground

   For planting: how `tall` its stem and how large its bloom (a petal's
   length; a ball's radius), m; `tilt`, how far its bloom faces away from
   straight up (rad); `face`, how far to either side of the light it may
   face (rad, both sides together: 6.28 any way); `lean`, the most its
   stem leans by itself (as the sine of the angle); `high`: tall enough
   to be kept off the camera's path; `vary`: how many of it are of its
   other colour (TINT.other). And its shape, for the shaders (see HEAD):
   `kind` (0 petals about a hub, 1 a ball of seeds, 2 a dome), petals
   `count`, how far they `cup` (rad from the bloom's axis: 1.57 flat),
   the `heart`'s radius, a petal's half-width `wide` and how short the
   shortest is (`long`), all in lengths of a petal, its `form` (0 broad,
   1 a strap, 2 a hair, 3 pointed), how `flat` a ball or a dome is (1
   round), whether a dome is of florets with gaps (`grain`), how
   `bright` its petals are struck (and how much less toward their tips:
   `fade`), the set its petals are `struck` from if not the one its form
   has, and the sets its far-off `mark` and its
   `core` are struck from; then its leaves: how many, how long (m), how
   wide (lengths), how far they point `out` from straight up, how they
   `droop`, their form (1 a leaf, 2 a blade, 3 a frond, 4 a rust frond)
   and how far `up` the stem they sit (0: all at the root). The last
   three have no bloom. */
const SPECIES = [
  { name: "cosmos", tall: [0.52, 0.86], large: [0.105, 0.15], tilt: [0.6, 1.25], face: 3.6, lean: 0.24, high: true, vary: 0.24,
    kind: 0, count: 8, cup: 1.0, heart: 0.16, wide: 0.46, long: 0.86, form: 0, flat: 1, grain: 0, bright: 1, struck: "", mark: "eye", core: "tuft",
    leaves: 2, leaf: 0.26, broad: 0.05, out: 0.8, droop: 0.12, shape: 1, up: 0.5 },
  { name: "oxeye", tall: [0.34, 0.6], large: [0.078, 0.106], tilt: [0.5, 1.0], face: 0.9, lean: 0.1, high: false, vary: 0,
    kind: 0, count: 13, cup: 1.46, heart: 0.36, wide: 0.15, long: 0.93, form: 1, flat: 1, grain: 0, bright: 1, struck: "", mark: "eye", core: "eye",
    leaves: 3, leaf: 0.12, broad: 0.24, out: 1.0, droop: 0.25, shape: 1, up: 0.72 },
  { name: "spray", tall: [0.26, 0.56], large: [0.024, 0.036], tilt: [0.2, 0.9], face: 2.6, lean: 0.46, high: false, vary: 0,
    kind: 0, count: 6, cup: 1.4, heart: 0.36, wide: 0.3, long: 0.9, form: 1, flat: 1, grain: 0, bright: 0.7, struck: "cross", mark: "cross", core: "eye",
    leaves: 1, leaf: 0.05, broad: 0.3, out: 0.9, droop: 0.2, shape: 1, up: 0.55 },
  { name: "clock", tall: [0.42, 0.76], large: [0.07, 0.1], tilt: [0, 0.2], face: 6.28, lean: 0.07, high: true, vary: 0.25,
    kind: 1, count: 0, cup: 0, heart: 0.16, wide: 0, long: 1, form: 0, flat: 1, grain: 0, bright: 1, struck: "", mark: "fluff", core: "eye",
    leaves: 5, leaf: 0.17, broad: 0.2, out: 1.38, droop: 0.2, shape: 1, up: 0 },
  { name: "plume", tall: [0.28, 0.54], large: [0.11, 0.15], tilt: [0.3, 1.0], face: 6.28, lean: 0.16, high: false, vary: 0.3,
    kind: 1, count: 0, cup: 0, heart: 0.1, wide: 0, long: 1, form: 0, flat: 0.62, grain: 0, bright: 1, struck: "", mark: "wisp", core: "speck",
    leaves: 2, leaf: 0.1, broad: 0.22, out: 1.2, droop: 0.3, shape: 3, up: 0 },
  { name: "spider", tall: [0.38, 0.7], large: [0.098, 0.134], tilt: [0.2, 0.8], face: 2.6, lean: 0.2, high: true, vary: 0.3,
    kind: 0, count: 11, cup: 1.66, heart: 0.07, wide: 0.034, long: 0.42, form: 2, flat: 1, grain: 0, bright: 0.9, struck: "", mark: "speck", core: "speck",
    leaves: 3, leaf: 0.15, broad: 0.22, out: 1.05, droop: 0.4, shape: 4, up: 0.14 },
  { name: "aster", tall: [0.3, 0.56], large: [0.07, 0.096], tilt: [0.3, 0.9], face: 1.8, lean: 0.14, high: false, vary: 0.34,
    kind: 0, count: 16, cup: 1.42, heart: 0.2, wide: 0.075, long: 0.84, form: 2, flat: 1, grain: 0, bright: 1, struck: "cross", mark: "cross", core: "eye",
    leaves: 3, leaf: 0.07, broad: 0.16, out: 0.9, droop: 0.2, shape: 1, up: 0.7 },
  { name: "star", tall: [0.17, 0.32], large: [0.075, 0.105], tilt: [0.1, 0.6], face: 2.6, lean: 0.1, high: false, vary: 0,
    kind: 0, count: 9, cup: 1.34, heart: 0.2, wide: 0.17, long: 0.88, form: 3, flat: 1, grain: 0, bright: 1, struck: "", mark: "eye", core: "eye",
    leaves: 3, leaf: 0.1, broad: 0.28, out: 1.2, droop: 0.3, shape: 1, up: 0 },
  { name: "anemone", tall: [0.12, 0.26], large: [0.062, 0.088], tilt: [0.1, 0.7], face: 2.6, lean: 0.1, high: false, vary: 0.3,
    kind: 0, count: 7, cup: 1.25, heart: 0.24, wide: 0.36, long: 0.92, form: 3, flat: 1, grain: 0, bright: 1, struck: "zig", mark: "eye", core: "eye",
    leaves: 3, leaf: 0.09, broad: 0.42, out: 1.25, droop: 0.2, shape: 1, up: 0 },
  { name: "marigold", tall: [0.16, 0.34], large: [0.052, 0.074], tilt: [0.1, 0.7], face: 3.0, lean: 0.12, high: false, vary: 0.4,
    kind: 0, count: 14, cup: 1.3, heart: 0.6, wide: 0.24, long: 0.9, form: 0, flat: 1, grain: 0, bright: 1, struck: "", mark: "button", core: "pom",
    leaves: 3, leaf: 0.07, broad: 0.3, out: 1.0, droop: 0.2, shape: 1, up: 0.5 },
  { name: "button", tall: [0.1, 0.26], large: [0.034, 0.05], tilt: [0, 0.5], face: 6.28, lean: 0.12, high: false, vary: 0,
    kind: 2, count: 0, cup: 0, heart: 1, wide: 0, long: 1, form: 0, flat: 0.85, grain: 0, bright: 1, struck: "", mark: "button", core: "button",
    leaves: 2, leaf: 0.05, broad: 0.3, out: 1.1, droop: 0.2, shape: 1, up: 0.2 },
  { name: "umbel", tall: [0.5, 0.78], large: [0.08, 0.11], tilt: [0, 0.35], face: 6.28, lean: 0.14, high: true, vary: 0.34,
    kind: 2, count: 0, cup: 0, heart: 1, wide: 0, long: 1, form: 0, flat: 0.3, grain: 1, bright: 1, struck: "", mark: "tuft", core: "tuft",
    leaves: 2, leaf: 0.1, broad: 0.2, out: 0.9, droop: 0.3, shape: 3, up: 0.45 },
  { name: "mound", tall: [0.03, 0.08], large: [0.075, 0.115], tilt: [0, 0.25], face: 6.28, lean: 0.05, high: false, vary: 0,
    kind: 2, count: 0, cup: 0, heart: 1, wide: 0, long: 1, form: 0, flat: 0.42, grain: 1, bright: 1, struck: "", mark: "speck", core: "speck",
    leaves: 3, leaf: 0.05, broad: 0.3, out: 1.3, droop: 0.2, shape: 1, up: 0 },
  { name: "grass", tall: [0.14, 0.36], large: [0, 0], tilt: [0, 0], face: 6.28, lean: 0, high: false, vary: 0,
    kind: 0, count: 0, cup: 0, heart: 0, wide: 0, long: 1, form: 0, flat: 1, grain: 0, bright: 1, struck: "", mark: "ground", core: "ground",
    leaves: 4, leaf: 1, broad: 0.035, out: 0.32, droop: 0.22, shape: 2, up: 0 },
  { name: "fern", tall: [0.16, 0.3], large: [0, 0], tilt: [0, 0], face: 6.28, lean: 0, high: false, vary: 0,
    kind: 0, count: 0, cup: 0, heart: 0, wide: 0, long: 1, form: 0, flat: 1, grain: 0, bright: 1, struck: "", mark: "ground", core: "ground",
    leaves: 4, leaf: 1, broad: 0.2, out: 0.95, droop: 0.4, shape: 3, up: 0 },
  { name: "leaves", tall: [0.1, 0.2], large: [0, 0], tilt: [0, 0], face: 6.28, lean: 0, high: false, vary: 0,
    kind: 0, count: 0, cup: 0, heart: 0, wide: 0, long: 1, form: 0, flat: 1, grain: 0, bright: 1, struck: "", mark: "ground", core: "ground",
    leaves: 5, leaf: 1, broad: 0.42, out: 1.15, droop: 0.3, shape: 1, up: 0 },
];
const KIND = Object.fromEntries(SPECIES.map((s, k) => [s.name, k]));
const HEADED = 13; // the first so many have blooms
const STRANDS = 6; // a flower's strands: its stem and five leaves at the most
const SEGMENTS = 8; // straight pieces a strand is drawn in

/* The ground. PITCH: how far apart the places a flower may be rooted are
   (m). The flowers stand in clusters, as they do in the photograph: tall
   whites to the sides, clocks and orange spiders together, sprays of
   small daisies with ox-eyes among them, pinks, plumes, yellow
   marigolds and buttons, a carpet of low white mounds and anemones,
   ferns; and between them ground with little on it. PLOT: the lattice the clusters' middles are on (m);
   BARE.clusters: the share of its plots that hold one; BARE.open: the
   share of the places outside every cluster that are planted (grass, a
   fern, a lone button). COMPANIES: what a cluster may be: its `share` of
   the clusters, its kinds and their shares, how far it reaches (m; it is
   an ellipse with a ragged edge, as round as `round` at the least), how
   many of its places are planted at its middle (`fill`; fewer toward its
   edge), and whether it keeps to the sides of the camera's path (`flank`:
   the tall ones do, so that they pass close by on either hand and stand
   in front of what is further off). RANGE: how far off flowers are
   planted at all; THIN: how near the camera every one of them shows
   (further off, fewer and fewer do, so that the far field stays a scatter
   of marks and not a wash), on small or slow screens less far. SPECKS:
   the points of the ground itself, m apart. */
const PITCH = 0.24;
const PLOT = 1.7;
const BARE = { clusters: 0.8, open: 0.06 };
const COMPANIES = [
  { name: "tall whites", share: 0.17, kinds: [["cosmos", 0.5], ["oxeye", 0.3], ["aster", 0.08], ["grass", 0.12]], reach: [0.6, 1.15], round: 0.55, fill: 0.9, flank: true },
  { name: "clocks", share: 0.12, kinds: [["clock", 0.44], ["plume", 0.26], ["umbel", 0.14], ["fern", 0.16]], reach: [0.55, 1.0], round: 0.55, fill: 0.86, flank: true },
  { name: "embers", share: 0.09, kinds: [["spider", 0.46], ["marigold", 0.16], ["aster", 0.18], ["fern", 0.2]], reach: [0.55, 1.0], round: 0.55, fill: 0.86, flank: true },
  { name: "pinks", share: 0.09, kinds: [["aster", 0.42], ["umbel", 0.26], ["cosmos", 0.16], ["leaves", 0.16]], reach: [0.5, 0.95], round: 0.55, fill: 0.84, flank: true },
  { name: "plumes", share: 0.13, kinds: [["plume", 0.44], ["star", 0.2], ["anemone", 0.2], ["grass", 0.16]], reach: [0.5, 0.95], round: 0.6, fill: 0.8, flank: false },
  { name: "sprays", share: 0.14, kinds: [["spray", 0.42], ["oxeye", 0.24], ["anemone", 0.12], ["star", 0.1], ["grass", 0.12]], reach: [0.5, 0.95], round: 0.6, fill: 0.72, flank: false },
  { name: "golds", share: 0.09, kinds: [["marigold", 0.4], ["button", 0.16], ["star", 0.2], ["oxeye", 0.12], ["grass", 0.12]], reach: [0.5, 0.9], round: 0.6, fill: 0.8, flank: false },
  { name: "carpet", share: 0.11, kinds: [["mound", 0.38], ["anemone", 0.26], ["star", 0.14], ["leaves", 0.22]], reach: [0.5, 0.9], round: 0.6, fill: 0.84, flank: false },
  { name: "ferns", share: 0.06, kinds: [["fern", 0.5], ["leaves", 0.3], ["grass", 0.2]], reach: [0.5, 0.9], round: 0.5, fill: 0.8, flank: false },
];
const OPEN = [["grass", 0.62], ["fern", 0.12], ["leaves", 0.12], ["button", 0.06], ["mound", 0.08]]; // what stands on open ground
const SPRAY = [3, 5]; // heads to a spray: from so many to so many
// What the pointer brings up: every kind that is worth a look, in runs. A run is of one kind, picked from these
// (the lighter ones a little more often), and lasts for `run` m of the pointer's way (between the two), or as
// many seconds of its staying, divided by `pace` (about a second): so a stretch of a trail is of one kind and
// the next of another, a patch two seconds old is of two or three and fills out with more, and a curve drawn
// across the meadow reads as a line of blooms.
// `own` of what comes up is of the run's kind; the rest of the kinds that grow where it is.
const BROUGHT = { own: 0.72, run: [0.9, 1.9], pace: 1.4, kinds: [["oxeye", 0.14], ["cosmos", 0.11], ["aster", 0.11], ["star", 0.1], ["anemone", 0.1], ["plume", 0.09],
  ["marigold", 0.08], ["spray", 0.07], ["spider", 0.06], ["clock", 0.06], ["umbel", 0.06], ["button", 0.02]] };
const RANGE = { dense: 19, light: 13 };
const THIN = { dense: 6.5, light: 4.5 };
const SPECKS = { apart: 0.14, most: 70000 };
const SIGHT = { near: [0.4, 0.8] }; // m from the eye: nothing nearer than the first shows, everything past the second does
const PATH = 0.42; // m either side of the camera's path kept clear of the tall kinds

/* Framings, by the field's names (SHOTS in js/field.js): how far the
   camera looks down (deg), how high it is (m), and its lens (half the
   band's height over the focal length, on a wide band: a tall one is
   seen through a wider one still, as Topography's is). At home it stands
   well above the flowers and back from them, looking down through a
   lens a little wider than Topography's, so that the band holds several
   drifts of them from side to side and its nearest blooms are still
   large enough to be told by their petals. The intro's line is the
   ground seen from its own level, edge-on; behind the lists the field is
   seen from above, its blooms face on. */
const SHOTS = {
  line:      { pitch: 0,  height: 0.012, lens: 0.32 },
  landscape: { pitch: 27, height: 2.7,   lens: 0.38 },
  texture:   { pitch: 90, height: 3.4,   lens: 0.32 },
  calm:      { pitch: 44, height: 3.3,   lens: 0.34 },
};
/* The landscape is pulled back only as far as the band has room for: on a
   band of ROOM.span[0] px or less in height (a phone's on its side, a
   small window's) it is CLOSE, from ROOM.span[1] px up it is
   SHOTS.landscape, and in between in between. A narrow band (a phone's
   held upright) is seen through a wider lens, which makes everything
   smaller in the same way: it counts for `narrow` of its width, if that
   is less than its height. So the nearest blooms keep their petals on a
   small band. */
const CLOSE = { pitch: 20, height: 1.35, lens: 0.32 };
const ROOM = { span: [280, 440], narrow: 0.7 };
const RATE = { pitch: 1.9, height: 1.9, lens: 1.9, amplitude: 2.2, opacity: 3.2 };

/* The camera's own motion. It drifts forward (`speed`, m/s), as
   Topography's does, from a place `from` m along its path: where the
   ground by the path is well planted for a good while, with many kinds
   near and far, on a narrow band (which sees little to either side of
   the path) as on a wide one. The pointer turns it, as it does Topography's, about a spot of
   the ground ahead: in the middle of the meadow, `pivot` m off, which is
   further than the ground in the middle of its view. So the far field
   hardly moves, the horizon not at all, and what is near shifts against it: a
   near bloom is seen to move across the cluster behind it, and to show
   a little of what it hid. It turns little: with the pointer at the
   band's edge, `turn[1]` degrees on a wide band (one whose view reaches
   `view[1]` degrees to either side of its middle) and `turn[0]` on a
   narrow one, a phone's held upright (`view[0]` degrees), in between in
   between (by the owner's choice: one degree, and half a degree). It
   follows the pointer on
   Topography's spring (`spring` 1/s2, `damp` 1/s): it sets off from
   rest, is carried through a reversal, and comes back to the middle the
   same way when the pointer leaves. It neither looks up nor down for
   the pointer, and never rolls. Seen from straight above there is no
   heading to turn, and it only shifts aside, as if the spot it turned
   about were `least` m off. No spot of ground under the pointer is taken
   to be further off than `reach` m. */
const DRIFT = { speed: 0.2, from: 104 };
const STEER = { turn: [0.5, 1], view: [21, 49], pivot: 9, spring: 38, damp: 11, least: 1.5, reach: 14 };

/* The breeze at rest: how far a stem sways (the sine of its angle), and how fast (rad/s). */
const BREEZE = { by: 0.045, pace: 0.9 };

/* Growing under the pointer. Where the pointer is, as the camera sees it
   in that frame, flowers come up at once, whatever the camera is still
   doing; and how many goes by how long the pointer has been about the
   place.

   Along its way over the ground `along` come up to a metre, however
   fast it goes (between one frame's spot and the next, so that a fast
   sweep leaves no gaps; a move of more than `jump` m is taken for a new
   start), each meant for a spot within `reach` m of the way: a light
   trail. Beside that, `rate` a second come up where it is, once it has
   been about the place for a third of a second; fewer before (so a slow pass
   leaves a fuller trail than a quick one, and a quick one hardly more
   than the light trail). How long it has been about a place is kept by
   where it has lately been: a hand's small movements, within `hold` m,
   leave that where it is, and it is lost as the pointer moves off.

   Where it stays, the stems come up in waves, `wave` s apart (the first
   two the moment it arrives), each wave reaching further out than the
   one before, from `spread[0]` m to `spread[1]` m about the place over
   `full` s, into the gaps: no flower is meant for a spot within `apart`
   m of another's the pointer brought up (nor so near that their blooms
   would more than touch: `clear` times their two sizes), nor rooted
   within `near` m of one that stood there before. So the patch fills
   out and widens until there is no room left in it, and then stops,
   and each bloom in it can still be told.

   Each is rooted so that `aim` of its height is what the pointer was
   on: at 0 its root is at that spot of the ground; at 1 its bloom is
   where the pointer was on the screen, its root as much nearer the
   camera as that takes (so that a trail is a line of blooms where it
   was drawn, their stems below it). It starts within `soon` s (in a
   wave, within `stagger` s of the wave), and takes between the two of
   `pace` s to grow: its stem first, in the light green of new growth,
   then its bud opens. They come in runs of a kind, with some of the
   kinds that grow there among them (see BROUGHT). Once the pointer has been away from a flower for between
   the two of `linger` s it goes back into the soil over `wither` s: the
   oldest first, so that a trail goes from its start; with `rests`, that
   time does not begin while the pointer stays where it is on the band:
   a trail waits while its end fills out, and goes its full time after
   the pointer has moved on (the owner's choice). No more than `cap` stand at
   once (the oldest go early). While the pointer is on the band the
   camera drifts on at `slow` of its pace, so that a trail stays where it
   was drawn. */
const GROW = { reach: 0.16, aim: 1, along: 3, rate: 12, wave: 0.4, spread: [0.22, 0.8], full: 2.6, hold: 0.6, apart: 0.17, clear: 1, near: 0.1,
  pace: [0.45, 0.8], soon: 0.08, stagger: 0.12, linger: [1.2, 1.8], rests: true, wither: 1.1, cap: 420, jump: 5, slow: 0.3 };

/* A gust, at a press: a band of wind that crosses the patch about the
   press's spot (where the flowers seen under the pointer stand: those
   `about` m high, by GROW.aim), `reach` m in radius, the way that is
   down the screen: it
   reaches the patch's far side at once and its near side `sweep` s
   later. Each flower has its own turn. When the band reaches it its stem
   goes over in `rise` s, from its root, more and more toward its tip
   (CURVE), as far as `lean` (the sine of the angle; less toward the
   patch's edge; a tall stem further than a short one, by `taller` from
   the shortest to the tallest); `hold` s later it is let go and springs
   back (`freq` rad/s, a tall stem more slowly; damped by `damp` 1/s) to
   exactly where it was. So the far flowers are standing up again while
   the near ones are still going over. Its bloom follows `lag` s behind.
   Gusts add up, `count` at a time: a press while flowers are still
   coming back bends them on from where they are. Meanwhile the camera is
   kept `steady` s: it turns no further, and drifts on at `slow` of its
   pace. */
const GUST = { reach: 1.7, about: 0.45, sweep: 0.7, rise: 0.13, hold: 0.1, lean: 0.84, taller: 0.36, freq: 13, damp: 4.4, lag: 0.08, steady: 0.9, slow: 0.3, life: 2.8, count: 6 };
const CURVE = 2.3; // how a stem bends along its length: its tip's way times (how far up it) to this power

/* A change of palette (Mono, Color) goes as the light would come: from
   the glow at the far end of the field toward the camera, things `to` m
   off or further first and those `from` m or nearer `spread` (of the
   change) later, a bloom `lead` ahead of the green about it; each takes
   `span` of the change to turn. */
const LIGHT = { from: 1.5, to: 12, spread: 0.68, lead: 0.2, span: 0.3 };

/* MONO — the meadow in grays. Not the colours' own grays, in which a
   daisy's eye, the shaded side of its rays and the stem under it are all
   one gray: every part has a gray of its own (GRAY), the light comes from
   one side, and what is near is given room among what is behind it.

   `film`: how much of red, green and blue a part's gray is made of. Less
   red and more blue than the eye's, as on old film: yellow and orange come
   out darker than white, so a kind is told by how light it is as well. A
   bloom's heart is then set off from its petals: under light petals no
   lighter than `heart[0]` of their gray, in darker ones at least
   `heart[1]` lighter.

   `from`: where the light comes from, in the field's own directions (x to
   the right of the camera's path, y up, z along the path): above, to the
   left, and a little behind the camera. It stays where it is as the
   camera turns: nothing here goes by where the eye is. `fill`: what a
   face turned away from it has all the same. A petal is taken to arch
   (`arch`, rad: how far its face has turned outward by its tip), so the
   petals on the side of the light are lit and those across the bloom are
   in shade, darker toward their tips; and the side of a bloom away from
   the light is in the bloom's own shade besides (`lee`: what it keeps; a
   ball of seeds or a dome, which has no petals to arch, keeps `round`,
   and darkens across its width; a hair, which has no face to turn, is
   lit half round whichever way it points).
   `through`: what a petal seen from behind shows of the light on its
   face. `throat`: what the petals keep down by the heart; `lap`: how much
   darker one is where it lies under the next; `under`: what a stem keeps
   under its own bloom, and `foot`: down among the others.

   The character follows the light, the gray the part: a part in full
   light is struck with the heaviest character of its set, one in shade
   with a lighter one, one in the dark of a throat with its point
   (`dense`: how fast the characters lighten as the light falls: the
   light, to this power, is how heavily it is struck), each in the part's
   own gray under that light. So a heart is a heavy character in a dark
   gray among light ones.

   `soft`: far off, everything draws toward the paper's gray: from so many
   m to so many, by so much at the most. `least`: nothing is struck nearer
   the paper's gray than this (on a gray page a part of the paper's own
   gray would be lost in it: there, what is lighter than the paper is
   struck lighter than it and what is darker, darker).

   `lane`, `ring`: the room a near stem and a near bloom are given among
   what stands behind them: so many characters to either side of the stem,
   and about the bloom's own outline, in which nothing shows that is
   further off than `behind` m past the stem (a quarter of that past the
   bloom's own far side). (Where two things meet in one character's
   cell the screen gives it to the one later in SETS, whichever is nearer:
   with room about it, a near stem has its cells to itself through a
   cluster behind it, and a bloom its outline.) They narrow to nothing
   between `near[0]` and `near[1]` m off.

   `own`: what the pointer has brought up is set apart from the meadow
   it stands in. Its blooms have a light of their own for as long as they
   stand: they are spared so much of the shade the others are in (1: all
   of it, lit evenly), and are lighter than their kind by six tenths of
   that (toward white); its room is so many times as wide; and (the third
   number: 1 wholly, 0 not at all) it does not draw toward the paper with
   distance, and has its room however far off.

   PAGE: the paper the band is typed on, as a gray; how faintly the
   screen strikes its lightest characters there (js/ascii.js, STRIKE: the
   gray a character is struck in allows for it); and whether it is a gray
   paper, on which what is light by nature (petals, seeds) is struck
   lighter than the paper whatever shade it stands in, and what is dark
   (hearts; and, more quietly, stems, leaves, the soil) darker. By theme.
   (The light page is out of reach on the site for now, see README: its
   numbers are kept ready for it, and were checked through a hook.) */
const MONO = {
  film: [0.2, 0.52, 0.28], heart: [0.5, 0.32],
  from: [-0.52, 0.76, -0.4], fill: 0.42, arch: 1.1, lee: 0.8, round: 0.6, through: 0.6, throat: 0.6, lap: 0.5, under: 0.42, foot: 0.62,
  dense: 0.75,
  soft: [4, 9.5, 0.6], least: 0.1,
  lane: 1, ring: 1, behind: 0.12, near: [5.5, 8.5],
  own: [0.7, 1.7, 1],
};
const PAGE = { dark: [0.07, 0.5, 0], light: [0.608, 0.82, 1] };

const clamp = (value, min, max) => Math.min(Math.max(value, min), max);
const ease = (x) => { const t = clamp(x, 0, 1); return t * t * (3 - 2 * t); };
const smooth = (a, b, x) => ease((x - a) / (b - a));

const float = (v) => Number(v).toFixed(4);
const floats = (list) => `float[${list.length}](${list.map(float).join(", ")})`;
const vec3 = (c) => `vec3(${c.map(float).join(", ")})`;
const vec3s = (list) => `vec3[${list.length}](${list.map(vec3).join(", ")})`;
const table = (key) => floats(SPECIES.map((s) => s[key]));

/* GRAY — each part's own gray in Mono (0 black, 1 white): its colour's,
   as MONO's film takes it; a heart's, set off from its petals'. */
const gray = (c) => c[0] * MONO.film[0] + c[1] * MONO.film[1] + c[2] * MONO.film[2];
const setOff = (heart, petal) => (petal > 0.7 ? Math.min(heart, MONO.heart[0] * petal) : Math.min(Math.max(heart, petal + MONO.heart[1]), 0.96));
const GRAY = {
  petal: TINT.petal.map(gray),
  other: TINT.other.map(gray),
  heart: TINT.heart.map((c, k) => setOff(gray(c), gray(TINT.petal[k]))),
  stem: gray(TINT.stem[0]),
  leaf: gray(TINT.leaf[0]),
  frond: gray(TINT.frond),
  fresh: gray(TINT.fresh),
  ground: TINT.ground.map(gray),
  mist: TINT.mist.map(gray),
  speck: gray(TINT.speck),
};

/* What every shader of the field has. */
const SHARED = `
precision highp float;
precision highp int;

const float PI = 3.14159265;
const float TAU = 6.2831853;
const int HEADED = ${HEADED};
${SETS.map(([name], i) => `const float SET_${name.replace(/[A-Z]/g, (c) => `_${c}`).toUpperCase()} = ${i + 1}.0;`).join("\n")}

uniform mat4 uViewProj;
uniform vec3 uEye;       // the eye, about the camera's place on the ground
uniform vec3 uForward;   // the camera's axes
uniform vec3 uRight;
uniform vec3 uUp;
uniform vec2 uTravel;    // the camera's place on the ground
uniform float uTime;     // s
uniform float uAmplitude; // the page's: how far the field has risen (0-1)
uniform vec4 uScreen;    // the picture: its width and height (texels), the focal length (texels), a character's width (texels)
uniform vec4 uSight;     // m from the eye: nothing shows nearer than x, all of it past y; it thins from z to nothing at w
uniform float uTyped;    // 1: drawn as a picture in parts, for the screen to type; 0: to be looked at
uniform float uLit;      // the palette: 0 grays, 1 colours
// Mono (see MONO):
uniform vec4 uPage;      // the page: its paper as a gray, how faintly its lightest characters are struck, whether it is a gray page
uniform vec4 uKey;       // the light: where it comes from, and what a face turned from it has all the same
uniform vec4 uForm;      // a bloom under it: a petal's arch, what shows through a petal, what its throat keeps, how much darker where it laps under the next
uniform vec2 uLee;       // and what the side of it away from the light keeps: of petals, of a ball or a dome
uniform vec4 uTone;      // how fast the characters lighten as the light falls; what a stem keeps under its bloom, and at its foot; how far what the pointer brought up has a light of its own
uniform vec4 uSoft;      // far off a thing draws toward the paper: from, to (m), by how much; and the least a thing differs from the paper
uniform vec4 uRoom;      // the room a near thing is given: about a stem, about a bloom (characters); how far behind it (m); how many times as wide about what the pointer brought up
uniform vec2 uNear;      // it narrows to nothing from so far off to so far (m)
uniform float uKeep;     // how far what the pointer brought up is spared its distance

float hash1(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
float seen(float depth) { return smoothstep(uSight.x, uSight.y, depth) * (1.0 - smoothstep(uSight.z, uSight.w, depth)); }
// How late a change of palette reaches a thing this far from the eye (see LIGHT).
float lateAt(float depth) { return ${float(LIGHT.spread)} * (1.0 - smoothstep(${float(LIGHT.from)}, ${float(LIGHT.to)}, depth)); }
// How far the change from Mono to Color has come for a thing that late (0 grays, 1 colours).
float litAt(float late) { return smoothstep(0.0, 1.0, clamp((uLit - clamp(late, 0.0, 1.0) * ${float(1 - LIGHT.span)}) / ${float(LIGHT.span)}, 0.0, 1.0)); }
// Mono: how far toward the paper a thing this far off has drawn (\`own\`: 1 for what the pointer brought up, which has not).
float farAt(float depth, float own) { return (1.0 - own * uKeep) * uSoft.z * smoothstep(uSoft.x, uSoft.y, depth); }
// Mono: the light on a face (0-1) whose own direction is n; \`through\`: what shows of the light on its other side.
float lightOn(vec3 n, float through) {
  float direct = dot(n, uKey.xyz);
  return uKey.w + (1.0 - uKey.w) * min(max(direct, 0.0) + through * max(-direct, 0.0), 1.0);
}
// Mono: how heavily a part in that light is struck.
float dense(float light) { return pow(clamp(light, 0.0, 1.0), uTone.x); }
// Mono: what a spot of a ball or a dome keeps of its light: p, where it is from the thing's middle (in radii), and
// the way the thing faces. It darkens across the thing, from the side of the light to the side away from it.
float leeOf(vec3 p, vec3 axis) { return mix(uLee.y, 1.0, smoothstep(-0.3, 0.45, dot(p - axis * dot(p, axis), uKey.xyz))); }
`;

/* Fragments: what a part is struck with. */
const STRIKE = `
out vec4 fragColor;
const vec3 LUMA = vec3(0.2126, 0.7152, 0.0722);
const vec3 MIST = ${vec3(TINT.mist[0])};
const vec3 MIST_DEEP = ${vec3(TINT.mist[1])};

// What is there: struck in \`colour\`, as heavily as \`light\` (0-1), from the set of characters \`set\`; \`late\`: how
// late a change of palette reaches it. Too faint to be struck, it is not there at all. (Typed: the colour, and in
// alpha the set and the light, eight steps of it. Looked at: the colour, as strongly as its light.)
//
// The fragment shaders are built twice (see sets, in mount). Color's programs have none of what is between
// #ifdef MONO and #endif: they are what they were before Mono had a light of its own, and are built as fast.
// (Left to draw Mono, they draw it in the colours' own grays.) Mono's programs have all of it. A part is struck
// through STRIKE, whose last word, what it is in Mono, Color's programs never read.
#ifndef MONO
void strike(vec3 colour, float light, float set, float late) {
  float level = floor(clamp(light, 0.0, 1.0) * 7.0 + 0.5);
  if (level < 1.0) discard;
  colour = mix(vec3(dot(colour, LUMA)), colour, litAt(late));
  fragColor = uTyped > 0.5 ? vec4(colour, (set * 8.0 + level) / 255.0) : vec4(colour, level / 7.0);
}
#define STRIKE(colour, light, set, late, mono) strike(colour, light, set, late)
#else
// In Mono (see MONO) a part is struck in a gray instead, \`mono\`: its own gray under the light it stands in (0 black,
// 1 white), how heavily it is struck there, how far toward the paper it has drawn (farAt), and what it is by
// nature: light (a petal, a seed, a speck of light: 1), dark (a heart: 0), or dark and to be kept quiet (a stem,
// a leaf, the soil, the mist: 0.5).
#define STRIKE(colour, light, set, late, mono) strike(colour, light, set, late, mono)
void strike(vec3 colour, float light, float set, float late, vec4 mono) {
  float level = floor(clamp(light, 0.0, 1.0) * 7.0 + 0.5);
  float lit = litAt(late);
  if (lit < 1.0) {
    float weight = clamp(mono.y, 0.0, 1.0);
    float own = floor(weight * 7.0 + 0.5);
    float tone = clamp(mono.x, 0.0, 1.0);
    // On a gray page (PAGE) a white petal in shade would be the paper's own gray, or darker: there, what is
    // light by nature is struck lighter than the paper whatever shade it stands in, and the rest darker (what is
    // to be kept quiet, not as dark as it is: on such a paper the dark has more room than the light).
    bool lighter = uPage.z > 0.5 ? mono.w > 0.75 : tone >= uPage.x;
    if (uPage.z > 0.5) tone = lighter ? mix(uPage.x, 1.0, clamp((tone - 0.1) / 0.85, 0.0, 1.0)) : mono.w > 0.25 ? mix(uPage.x, min(tone, uPage.x), 0.62) : tone;
    // Drawn toward the paper's gray by its distance, and kept from being lost in it.
    tone = mix(tone, uPage.x, mono.z);
    float least = uSoft.w * (1.0 - 0.6 * mono.z);
    tone = lighter ? max(tone, uPage.x + least) : min(tone, uPage.x - least);
    // (The screen strikes a lighter character fainter: the gray handed over allows for that.)
    float struck = mix(uPage.y, 1.0, min(own * ${float(1.1 / 7)}, 1.0));
    vec3 ink = vec3(clamp(uPage.x + (tone - uPage.x) / struck, 0.0, 1.0));
    level = lit <= 0.0 ? own : floor(mix(weight, clamp(light, 0.0, 1.0), lit) * 7.0 + 0.5);
    colour = mix(ink, colour, lit);
  }
  if (level < 1.0) discard;
  fragColor = uTyped > 0.5 ? vec4(colour, (set * 8.0 + level) / 255.0) : vec4(colour, level / 7.0);
}
#endif

// A thing far off takes the colour of the mist it stands in.
vec3 hazed(vec3 colour, float depth) {
  return mix(colour, MIST, 0.5 * smoothstep(0.3 * uSight.w, uSight.w, depth));
}
`;

/* Vertices: a flower as it stands now. Its four attributes are what it
   is (see put); everything that moves is worked out from them here: how
   far it has grown, how it sways, and how the gusts lean it. */
const PLANT = `
layout(location = 0) in vec4 aPlace;  // where it is rooted (x, z), how tall its stem, how large its bloom
layout(location = 1) in vec4 aKind;   // its species, its own random number, which way its bloom faces, how far from straight up
layout(location = 2) in vec4 aLife;   // when it came up and when it began to go (s), how long it takes to grow (s), how far it has grown at rest (0-1)
layout(location = 3) in vec4 aBend;   // its stem's own lean (x, z), its turn as the field rises, how far off it shows

uniform vec4 uGust[${GUST.count}];    // each gust: its spot (x, z), when it began (s), its reach (m; 0: none)
uniform vec4 uWind[${GUST.count}];    // the way it goes (x, z), how long it takes to cross its patch (s), how far it leans a flower
uniform int uGusts;                   // how many of them blow just now (the first so many)
uniform vec2 uBreeze;                 // the breeze: how far, how fast

struct Plant {
  vec3 root;    // where it is rooted, about the camera's place
  float grown;  // 0 nothing above the soil, 1 in bloom
  float stem;   // its stem's length now (m)
  vec2 lean;    // its stem's lean now (x, z, the sine of the angle)
  vec3 tip;     // its stem's end
  vec3 axis;    // the way the bloom faces
  float open;   // how far the bloom has opened
  float size;   // the bloom's size now
  float depth;  // m from the eye
  float seen;   // how strongly it shows (0-1)
  float fresh;  // 1 as it comes up, 0 once it has grown
};

float eased(float x) { x = clamp(x, 0.0, 1.0); return x * x * (3.0 - 2.0 * x); }

// Whether the pointer brought this one up (see sprout: such a one rises by itself, and shows however far off).
float brought() { return aBend.z <= 0.0 && abs(aBend.w - 0.02) < 0.0005 ? 1.0 : 0.0; }

// How the gusts lean a flower rooted at r, its stem \`tall\` m, as it was \`lag\` s ago (see GUST).
vec2 gusts(vec2 r, float tall, float lag) {
  vec2 lean = vec2(0.0);
  float high = clamp(tall / 0.85, 0.0, 1.0);
  for (int i = 0; i < uGusts; i++) {
    vec4 g = uGust[i];
    vec4 w = uWind[i];
    vec2 off = r - g.xy;
    float reach = 1.0 - smoothstep(0.5, 1.0, length(off) / g.w);
    if (reach <= 0.0) continue;
    float t = uTime - lag - g.z - (dot(off, w.xy) / g.w * 0.5 + 0.5) * w.z;   // since the band reached it: the far side first, the near side last
    if (t <= 0.0) continue;
    float over = min(t / ${float(GUST.rise)}, 1.0);
    float back = t - ${float(GUST.rise + GUST.hold)};                            // since it was let go
    float freq = ${float(GUST.freq)} * (1.18 - 0.36 * high);
    float spring = back <= 0.0 ? 1.0 : exp(-${float(GUST.damp)} * back) * (cos(freq * back) + ${float(GUST.damp)} / freq * sin(freq * back));
    lean += w.xy * (w.w * reach * (1.0 - 0.5 * ${float(GUST.taller)} + ${float(GUST.taller)} * high) * (1.0 - (1.0 - over) * (1.0 - over)) * spring);
  }
  // (No two go over quite the same way.)
  float aside = (aKind.y - 0.5) * 0.5;
  return vec2(lean.x * cos(aside) - lean.y * sin(aside), lean.x * sin(aside) + lean.y * cos(aside));
}

// A point of a flower's stem, s of the way up it: it leaves the soil upright, and bends over more and more toward its tip.
vec3 stemAt(vec3 root, vec2 lean, float stem, float s) {
  float bend = pow(s, ${float(CURVE)});
  float drop = 1.0 - sqrt(max(1.0 - dot(lean, lean), 0.0));
  return root + vec3(lean.x * bend, s - drop * bend, lean.y * bend) * stem;
}

Plant plant() {
  Plant p;
  vec2 at = aPlace.xy - uTravel;
  p.root = vec3(at.x, 0.0, at.y);
  float up = eased((uTime - aLife.x) / max(aLife.z, 0.01));
  float gone = eased((uTime - aLife.y) / min(${float(GROW.wither)}, 1.6 * max(aLife.z, 0.3)));
  float risen = smoothstep(aBend.z * 0.6, aBend.z * 0.6 + 0.4, uAmplitude);
  p.grown = aLife.w * up * (1.0 - gone) * risen;
  p.fresh = (1.0 - up) * (1.0 - gone);
  p.stem = aPlace.z * eased(p.grown / 0.72);
  vec2 sway = uBreeze.x * vec2(sin(uTime * uBreeze.y + aPlace.x * 1.7 + aPlace.y * 0.6 + aKind.y * 6.28),
    sin(uTime * uBreeze.y * 0.77 + aPlace.x * 0.5 - aPlace.y * 1.3 + aKind.y * 4.1));
  vec2 lean = aBend.xy + sway + gusts(aPlace.xy, aPlace.z, 0.0);
  float most = length(lean);
  if (most > 0.93) lean *= 0.93 / most;
  p.lean = lean;
  p.tip = stemAt(p.root, lean, p.stem, 1.0);
  // The bloom follows a moment later, and nods a little further than its stem.
  vec2 nod = aBend.xy + sway + gusts(aPlace.xy, aPlace.z, ${float(GUST.lag)}) * 1.3;
  vec3 facing = vec3(sin(aKind.w) * cos(aKind.z), cos(aKind.w), sin(aKind.w) * sin(aKind.z));
  p.axis = normalize(facing + vec3(nod.x, -0.55 * dot(nod, nod), nod.y) * 1.15);
  p.open = smoothstep(0.55, 1.0, p.grown);
  p.size = aPlace.w * (0.3 + 0.7 * smoothstep(0.16, 1.0, p.grown));
  p.depth = length(p.tip - uEye);
  float own = uSight.z / pow(max(aBend.w, 1e-3), 0.7);         // how far off this one shows
  p.seen = smoothstep(uSight.x, uSight.y, p.depth) * (1.0 - smoothstep(0.8 * own, own, p.depth)) * (1.0 - smoothstep(0.7 * uSight.w, uSight.w, p.depth));
  return p;
}
`;

/* A strand: a flower's stem, or one of its leaves, as a ribbon that
   faces the eye along a curve. */
const STRAND_VERTEX = `#version 300 es
${SHARED}
${PLANT}
const float LEAVES[${SPECIES.length}] = ${table("leaves")};
const float LEAF[${SPECIES.length}] = ${table("leaf")};
const float BROAD[${SPECIES.length}] = ${table("broad")};
const float OUTWARD[${SPECIES.length}] = ${table("out")};
const float DROOP[${SPECIES.length}] = ${table("droop")};
const float SHAPE[${SPECIES.length}] = ${table("shape")};
const float UPSTEM[${SPECIES.length}] = ${table("up")};

out vec2 vRuns;        // the way it runs on the picture
out vec2 vOn;          // where on it: along (0-1), across (-1 to 1)
flat out vec4 vStrand; // its form (0 a stem, 1 a leaf, 2 a blade, 3 a frond), how strongly it shows, its distance, its own random number
flat out vec2 vThin;   // how much of the width drawn is its own (a strand thinner than a texel is drawn a texel wide, fainter); how fresh it is
flat out vec2 vUnder;  // Mono: how much of a stem's length, at its top, lies under its own bloom; whether the pointer brought it up

void main() {
  int species = int(aKind.x + 0.5);
  int which = gl_InstanceID % ${STRANDS};
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  // (A strand it does not have: nothing to work out.)
  if (which == 0 ? species >= HEADED : float(which - 1) >= LEAVES[species]) return;
  Plant p = plant();
  float s = float(gl_VertexID >> 1) / ${SEGMENTS}.0;
  float side = float(gl_VertexID & 1) * 2.0 - 1.0;
  if (p.seen <= 0.0 || p.grown < 0.004) return;

  vec3 at, along; // a point of it, and the way it runs there
  float wide;     // its half-width at its widest (m)
  float form;
  float chance = aKind.y;
  if (which == 0) {
    if (species >= HEADED) return;
    at = stemAt(p.root, p.lean, p.stem, s);
    along = normalize(stemAt(p.root, p.lean, p.stem, min(s + 0.05, 1.0)) - stemAt(p.root, p.lean, p.stem, max(s - 0.05, 0.0)) + vec3(0.0, 1e-5, 0.0));
    wide = 0.0035 + 0.045 * aPlace.w;
    form = 0.0;
  } else {
    float k = float(which - 1);
    if (k >= LEAVES[species]) return;
    float r1 = hash1(aKind.y * 53.0 + k * 7.3), r2 = hash1(aKind.y * 17.0 + k * 3.1);
    chance = r1;
    float unfolded = smoothstep(0.12, 0.62, p.grown);
    if (unfolded <= 0.0) return;
    float bearing = aKind.z + k * 2.39996 + r1 * 0.9;
    float out_ = OUTWARD[species] * (0.72 + 0.56 * r2);
    float long_ = (species >= HEADED ? aPlace.z : LEAF[species] * (0.5 + 5.0 * aPlace.w)) * (0.7 + 0.6 * r1) * unfolded;
    float up = UPSTEM[species] * (k + 1.0) / (LEAVES[species] + 1.0);
    vec3 a = stemAt(p.root, p.lean, p.stem, up);   // a leaf's own curve: from, by, to
    vec3 dir = normalize(vec3(sin(out_) * cos(bearing), cos(out_), sin(out_) * sin(bearing)) + vec3(p.lean.x, 0.0, p.lean.y) * 0.7);
    vec3 c = a + dir * long_ - vec3(0.0, DROOP[species] * long_, 0.0);
    vec3 b = a + dir * long_ * 0.55 + vec3(0.0, 0.12 * long_, 0.0);
    at = mix(mix(a, b, s), mix(b, c, s), s);
    along = normalize(mix(b - a, c - b, s) + vec3(0.0, 1e-5, 0.0));
    wide = BROAD[species] * long_;
    form = SHAPE[species];
  }

  vec3 across = normalize(cross(along, uEye - at));
  float profile = form < 0.5 ? 1.0 - 0.45 * s
    : form < 1.5 ? pow(max(sin(PI * pow(s, 0.8)), 0.0), 0.7)
    : form < 2.5 ? pow(1.0 - s, 0.6)
    : pow(max(sin(PI * pow(s, 0.7)), 0.0), 0.6);
  vec4 centre = uViewProj * vec4(at, 1.0);
  float texel = max(centre.w, ${float(NEAR)}) / uScreen.z;
  float want = wide * profile;
  float half_ = max(want, 0.6 * texel);
  vThin = vec2(form < 0.5 ? want / half_ : (profile > 0.02 ? clamp(want / half_ + 0.35, 0.0, 1.0) : 0.0), p.fresh);
  gl_Position = uViewProj * vec4(at + across * side * half_, 1.0);
  vec4 ahead = uViewProj * vec4(at + along * 0.02, 1.0);
  vRuns = (ahead.xy / max(ahead.w, 1e-4) - centre.xy / max(centre.w, 1e-4)) * uScreen.xy;
  vOn = vec2(s, side);
  vStrand = vec4(form, p.seen, p.depth, chance);
  vUnder = vec2(which == 0 ? clamp(1.5 * p.size / max(p.stem, 0.03), 0.06, 0.6) : 0.0, brought());
}`;

const STRAND_FRAGMENT = `#version 300 es
${SHARED}
${STRIKE}
in vec2 vRuns;
in vec2 vOn;
flat in vec4 vStrand;
flat in vec2 vThin;
#ifdef MONO
flat in vec2 vUnder;
#endif

const vec3 STEM = ${vec3(TINT.stem[0])};
const vec3 STEM_SHADE = ${vec3(TINT.stem[1])};
const vec3 LEAF = ${vec3(TINT.leaf[0])};
const vec3 LEAF_SHADE = ${vec3(TINT.leaf[1])};
const vec3 FROND = ${vec3(TINT.frond)};
const vec3 FRESH = ${vec3(TINT.fresh)};

void main() {
  float form = vStrand.x;
  vec2 runs = vRuns;
  if (runs.y < 0.0) runs = -runs;            // (a stroke runs neither way: take it upward)
  float slant = runs.x / max(runs.y, 1e-4);  // off upright, as a tangent
  float steep = abs(slant);
  float set;
  vec3 colour;
  float light;
#ifdef MONO
  vec2 mono;                                  // its gray under the light it stands in, and how heavily it is struck
#endif
  if (form < 0.5) {
    set = steep < 0.42 ? SET_STEM_V : steep > 2.4 ? SET_STEM_F : slant > 0.0 ? SET_STEM_R : SET_STEM_L;
    colour = mix(STEM_SHADE, STEM, 0.35 + 0.65 * smoothstep(0.05, 0.75, vOn.x) * (0.75 + 0.25 * vOn.y));
    light = 0.9 * mix(0.3, 1.0, vThin.x) * (1.0 - 0.7 * smoothstep(2.5, 7.0, vStrand.z));
#ifdef MONO
    // A stem is darker down among the others, and darkest where its own bloom stands over it; it keeps its
    // stroke all the way, so that it can be followed.
    float lit = mix(uTone.z, 1.0, smoothstep(0.05, 0.75, vOn.x)) * mix(1.0, uTone.y, smoothstep(1.0 - vUnder.x, 1.0 - 0.4 * vUnder.x, vOn.x));
    mono = vec2(${float(GRAY.stem * 0.72)} * lit, max(dense(lit), 0.62) * mix(0.3, 1.0, vThin.x) * (1.0 - 0.7 * smoothstep(3.4, 7.0, vStrand.z)));
#endif
  } else {
    // A frond is cut along its edges.
    if (form > 2.5 && abs(vOn.y) > 0.45 + 0.55 * step(0.5, fract(vOn.x * 7.0))) discard;
    set = steep < 0.38 ? SET_LEAF_U : steep > 2.2 ? SET_LEAF_F : slant > 0.0 ? SET_LEAF_R : SET_LEAF_L;
    colour = mix(LEAF_SHADE, LEAF, clamp(0.35 + 0.65 * vOn.x + 0.25 * vOn.y, 0.0, 1.0));
    if (form > 3.5 || (form > 2.5 && vStrand.w > 0.72)) colour = mix(colour, FROND, 0.8);
    light = (form > 1.5 && form < 2.5 ? 0.5 : 0.6) * mix(0.3, 1.0, vThin.x) * (0.75 + 0.25 * vStrand.w) * (1.0 - 0.6 * smoothstep(2.5, 7.0, vStrand.z));
#ifdef MONO
    // (A leaf is lighter toward its tip, out of the others' shade.)
    float lit = clamp(0.5 + 0.5 * vOn.x + 0.15 * vOn.y, 0.0, 1.0);
    mono = vec2((form > 3.5 || (form > 2.5 && vStrand.w > 0.72) ? ${float(GRAY.frond)} : ${float(GRAY.leaf)}) * lit, light);
#endif
  }
  // What is coming up is the light green of new growth, and struck a little harder.
  colour = mix(colour, FRESH, 0.7 * vThin.y);
  light = min(light * (1.0 + 0.4 * vThin.y), 1.0);
#ifdef MONO
  mono = vec2(mix(mono.x, ${float(GRAY.fresh)}, 0.7 * vThin.y), min(mono.y * (1.0 + 0.4 * vThin.y), 1.0));
#endif
  STRIKE(hazed(colour, vStrand.z), light * vStrand.y, set, lateAt(vStrand.z) + (form < 0.5 ? 0.04 : 0.1), vec4(mono.x, mono.y * vStrand.y, farAt(vStrand.z, vUnder.y), 0.5));
}`;

/* A bloom: a square that faces the eye and holds the whole of it, in
   which each fragment finds what the eye's ray through it meets: the
   bloom's own shape, standing where and facing as it does (see HEAD). */
const headVertex = (room) => `#version 300 es
${SHARED}
${PLANT}
const float KIND[${SPECIES.length}] = ${table("kind")};
const float FLAT[${SPECIES.length}] = ${table("flat")};

out vec3 vWorld;
flat out vec3 vApex;   // where the bloom sits on its stem
flat out vec3 vAxis;   // the way it faces, and two directions square to that
flat out vec3 vAcross;
flat out vec3 vOver;
flat out vec4 vHead;   // a petal's length now (m), how far it has opened, its own random number, its species
flat out vec4 vShow;   // how strongly it shows, its distance (m), how late its colour comes, its radius on the picture (texels)
flat out vec4 vAt;     // on the picture (texels): where it sits on its stem, and its middle
flat out vec2 vOwn;    // Mono: whether the pointer brought it up; the room about it (m)

void main() {
  Plant p = plant();
  int species = int(aKind.x + 0.5);
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  if (species >= HEADED || p.grown < 0.16 || p.seen <= 0.0) return;
  float kind = KIND[species];
  float size = p.size * (kind > 0.5 ? 0.4 + 0.6 * p.open : 0.55 + 0.45 * p.open);
  vec3 middle = p.tip + p.axis * size * (kind > 1.5 ? 0.3 * FLAT[species] : kind > 0.5 ? 0.92 * FLAT[species] : 0.0);
  vec4 clip = uViewProj * vec4(middle, 1.0);
  if (clip.w < ${float(NEAR)}) return;
  float texel = clip.w / uScreen.z;
  float half_ = max(size * 1.06, 1.5 * texel);
  vOwn = vec2(brought(), 0.0);
${room ? `  // (Its room: none about a bloom that is a mark or two, or far off, or once its colour has come.)
  float ring = uRoom.y * mix(1.0, uRoom.w, vOwn.x) * uScreen.w * texel * max(vOwn.x * uKeep, 1.0 - smoothstep(uNear.x, uNear.y, p.depth))
    * smoothstep(0.8, 1.6, size / texel / uScreen.w) * (1.0 - litAt(lateAt(p.depth) - ${float(LIGHT.lead)}));
  if (ring <= 0.0) return;
  half_ += ring;
  vOwn.y = ring;
` : ""}  vec2 corner = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2.0 - 1.0;
  vWorld = middle + (uRight * corner.x + uUp * corner.y) * half_;
  gl_Position = uViewProj * vec4(vWorld${room ? " + normalize(middle - uEye) * (1.1 * size + 0.25 * uRoom.z)" : ""}, 1.0);
  vec4 apex = uViewProj * vec4(p.tip, 1.0);
  vAt = vec4((apex.xy / apex.w * 0.5 + 0.5) * uScreen.xy, (clip.xy / clip.w * 0.5 + 0.5) * uScreen.xy);
  vApex = p.tip;
  vAxis = p.axis;
  vec3 side = normalize(cross(p.axis, abs(p.axis.y) < 0.95 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0)));
  float spin = aKind.y * 37.0;
  vec3 other = cross(p.axis, side);
  vAcross = side * cos(spin) + other * sin(spin);
  vOver = cross(p.axis, vAcross);
  vHead = vec4(size, p.open, aKind.y, aKind.x);
  vShow = vec4(p.seen * (1.0 - 0.45 * smoothstep(5.0, 11.0, p.depth)), clip.w, lateAt(p.depth) - ${float(LIGHT.lead)}, size / texel);
}`;
const HEAD_VERTEX = headVertex(false);

/* HEAD — the blooms' shapes. A bloom of petals is a cone about its axis,
   opened as far as its species cups (a daisy's nearly flat, a cosmos's a
   shallow bowl, a spidery one bent back past flat; a bud's a narrow
   funnel that opens out): the ray from the eye meets the cone twice at
   the most, its near wall and its far one, and whichever of those lies in
   a petal is seen, from outside or from inside. The petals are cut out of
   the cone by counting round it. In the middle sits the heart, a small
   ball. A clock is a ball of seeds, seen through; a button a dome. */
const HEAD_SHAPES = `
in vec3 vWorld;
flat in vec3 vApex;
flat in vec3 vAxis;
flat in vec3 vAcross;
flat in vec3 vOver;
flat in vec4 vHead;
flat in vec4 vShow;
flat in vec4 vAt;
flat in vec2 vOwn;

const float KIND[${SPECIES.length}] = ${table("kind")};
const float COUNT[${SPECIES.length}] = ${table("count")};
const float CUP[${SPECIES.length}] = ${table("cup")};
const float HEART[${SPECIES.length}] = ${table("heart")};
const float WIDE[${SPECIES.length}] = ${table("wide")};
const float LONG[${SPECIES.length}] = ${table("long")};
const float FORM[${SPECIES.length}] = ${table("form")};
const float FLAT[${SPECIES.length}] = ${table("flat")};
const float GRAIN[${SPECIES.length}] = ${table("grain")};
const float BRIGHT[${SPECIES.length}] = ${table("bright")};
const float MARK[${SPECIES.length}] = ${floats(SPECIES.map((s) => SET[s.mark]))};
const float PETAL_SET[${SPECIES.length}] = ${floats(SPECIES.map((s) => SET[s.struck] || 0))};
const float VARY[${SPECIES.length}] = ${table("vary")};
const float FADE[${SPECIES.length}] = ${floats(SPECIES.map((s) => s.fade || 0))};
const float CORE_SET[${SPECIES.length}] = ${floats(SPECIES.map((s) => SET[s.core]))};
const vec3 PETAL[${HEADED}] = ${vec3s(TINT.petal)};
const vec3 SHADE[${HEADED}] = ${vec3s(TINT.shade)};
const vec3 CORE[${HEADED}] = ${vec3s(TINT.heart)};
const vec3 DEEP[${HEADED}] = ${vec3s(TINT.deep)};
const vec3 OTHER[${HEADED}] = ${vec3s(TINT.other)};
const vec3 OTHER_SHADE[${HEADED}] = ${vec3s(TINT.otherShade)};
const vec3 STEM = ${vec3(TINT.stem[0])};
const vec3 MOON = normalize(vec3(0.25, 0.9, -0.36)); // where the light comes from: above, and a little behind the camera
// Mono: the petals' own gray, that of the kind's other colour, and the heart's (see GRAY).
const float GRAY_PETAL[${HEADED}] = ${floats(GRAY.petal)};
const float GRAY_OTHER[${HEADED}] = ${floats(GRAY.other)};
const float GRAY_HEART[${HEADED}] = ${floats(GRAY.heart)};

float noise3(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float n = dot(i, vec3(1.0, 57.0, 113.0));
  return mix(mix(mix(hash1(n), hash1(n + 1.0), f.x), mix(hash1(n + 57.0), hash1(n + 58.0), f.x), f.y),
    mix(mix(hash1(n + 113.0), hash1(n + 114.0), f.x), mix(hash1(n + 170.0), hash1(n + 171.0), f.x), f.y), f.z);
}

// Where a ray (from o, along d) meets a ball of radius r about the origin: the near and the far crossing (-1: it misses).
vec2 ball(vec3 o, vec3 d, float r) {
  float b = dot(o, d), c = dot(o, o) - r * r;
  float disc = b * b - c;
  if (disc < 0.0) return vec2(-1.0);
  float root = sqrt(disc);
  return vec2(-b - root, -b + root);
}

// The same for a ball pressed flat along the bloom's axis (as high as \`flat\` of its width); \`n\`: the way its
// skin faces at the near crossing.
vec2 pressed(vec3 o, vec3 d, float r, float flat_, out vec3 n) {
  float k = 1.0 / flat_ - 1.0;
  vec3 po = o + vAxis * k * dot(o, vAxis), pd = d + vAxis * k * dot(d, vAxis);
  float a = dot(pd, pd), b = dot(po, pd), c = dot(po, po) - r * r;
  float disc = b * b - a * c;
  n = vAxis;
  if (disc < 0.0) return vec2(-1.0);
  float root = sqrt(disc);
  vec2 t = vec2(-b - root, -b + root) / a;
  vec3 at = (po + pd * t.x) / r;
  n = normalize(at + vAxis * k * dot(at, vAxis));
  return t;
}

// Where it meets the cone about the bloom's axis with its point at the origin, cb the cosine of its opening: both crossings, nearest first.
vec2 cone(vec3 o, vec3 d, float cb) {
  float c2 = cb * cb;
  float dv = dot(d, vAxis), ov = dot(o, vAxis);
  float A = dv * dv - c2, B = dv * ov - c2 * dot(d, o), C = ov * ov - c2 * dot(o, o);
  if (abs(A) < 1e-7) return vec2(abs(B) < 1e-9 ? -1.0 : -C / (2.0 * B), -1.0);
  float disc = B * B - A * C;
  if (disc < 0.0) return vec2(-1.0);
  float root = sqrt(disc);
  float t1 = (-B - root) / A, t2 = (-B + root) / A;
  return t1 < t2 ? vec2(t1, t2) : vec2(t2, t1);
}

// Whether a spot of the cone (s from its point, phi round it) is in a petal; \`shade\`: how the petal is lit there by its own shape;
// \`on\`: where on the petal it is: how far along it (0 at its root, 1 at its tip), and how far across (-1 to 1, from one edge to the other).
bool petal(int species, float s, float phi, float len, float seed, float sb, float texel, out float shade, out float seam, out vec2 on) {
  float n = COUNT[species];
  float turn = phi / TAU * n + seed * 7.0;
  float own = len * (LONG[species] + (1.0 - LONG[species]) * hash1(floor(turn) * 1.7 + seed * 31.0));
  float u = s / own;
  on = vec2(u, 0.0);
  if (u >= 1.0) return false;
  float off = abs(fract(turn) - 0.5);
  float across = off * TAU / n * s * max(sb, 0.25);
  float form = FORM[species];
  float half_ = WIDE[species] * own * (form < 0.5 ? smoothstep(0.0, 0.42, u) * sqrt(1.0 - pow(u, 4.0))
    : form < 1.5 ? smoothstep(0.0, 0.12, u) * sqrt(1.0 - pow(u, 6.0))
    : form < 2.5 ? 1.0 - 0.5 * u
    : 2.6 * sqrt(u) * (1.0 - u));
  half_ = max(half_, 0.62 * texel);
  if (across > half_) return false;
  on.y = sign(fract(turn) - 0.5) * across / half_;
  // Darker down in the throat, and toward its edge. Two broad petals meet in a seam (about a character wide, so that it is typed).
  float arc = TAU / n * s * max(sb, 0.25);              // from one petal's middle to the next, here
  seam = form < 0.5 ? smoothstep(0.5 - min(0.36 * uScreen.w * texel / max(arc, 1e-5), 0.3), 0.5, off) * smoothstep(0.12, 0.3, u) : 0.0;
  shade = (1.0 - (form < 0.5 ? 0.0 : 0.25 * smoothstep(0.6, 1.0, across / half_))) * mix(0.6, 1.0, smoothstep(0.06, 0.45, u)) * (1.0 - FADE[species] * u);
  return true;
}

// The same, less exactly, for the room about a bloom (see MONO): whether the spot is in a petal or within \`room\` (m) of one.
bool nearPetal(int species, float s, float phi, float len, float seed, float sb, float texel, float room) {
  float n = COUNT[species];
  float turn = phi / TAU * n + seed * 7.0;
  float own = len * (LONG[species] + (1.0 - LONG[species]) * hash1(floor(turn) * 1.7 + seed * 31.0));
  if (s >= own + room) return false;
  float u = min(s / own, 1.0);
  float across = abs(fract(turn) - 0.5) * TAU / n * s * max(sb, 0.25);
  float form = FORM[species];
  float half_ = WIDE[species] * own * (form < 0.5 ? smoothstep(0.0, 0.42, u) * sqrt(1.0 - pow(u, 4.0))
    : form < 1.5 ? smoothstep(0.0, 0.12, u) * sqrt(1.0 - pow(u, 6.0))
    : form < 2.5 ? 1.0 - 0.5 * u
    : 2.6 * sqrt(u) * (1.0 - u));
  return across <= max(half_, 0.62 * texel) + room;
}

// The set of a ray's characters, by the way the ray runs on the picture.
float raySet(vec2 runs) {
  if (runs.y < 0.0) runs = -runs;
  float slant = runs.x / max(runs.y, 1e-4);
  float steep = abs(slant);
  return steep < 0.42 ? SET_RAY_V : steep > 2.4 ? SET_RAY_F : slant > 0.0 ? SET_RAY_R : SET_RAY_L;
}

// A star's points point: up, down, left and right have their own; the slanting ones are rays.
float starSet(vec2 runs) {
  float steep = abs(runs.x) / max(abs(runs.y), 1e-4);
  if (steep < 0.42) return runs.y > 0.0 ? SET_STAR_U : SET_STAR_D;
  if (steep > 2.4) return runs.x > 0.0 ? SET_STAR_R : SET_STAR_L;
  return runs.x * runs.y > 0.0 ? SET_RAY_R : SET_RAY_L;
}
`;

const HEAD_FRAGMENT = `#version 300 es
${SHARED}
${STRIKE}
${HEAD_SHAPES}
// What the bloom is, where this fragment looks at it: worked out here (part), struck in one place (main). (Struck
// where each kind's part is worked out, the shader held six copies of strike, and took half as long again to build.)
vec3 partColour;
float partLight, partSet;
#ifdef MONO
vec4 partMono;
#define PART(colour, light, set, mono) { partColour = colour; partLight = light; partSet = set; partMono = mono; return; }
#else
#define PART(colour, light, set, mono) { partColour = colour; partLight = light; partSet = set; return; }
#endif

void part() {
  int species = int(vHead.w + 0.5);
  float len = vHead.x, open = vHead.y, seed = vHead.z;
  float kind = KIND[species];
  vec3 o = uEye - vApex;
  vec3 d = normalize(vWorld - uEye);
  float texel = vShow.y / uScreen.z;
  float cells = vShow.w / uScreen.w;      // its radius, in characters
  bool other = fract(seed * 7.31) < VARY[species];   // (of its kind's other colour)
  vec3 lit = other ? OTHER[species] : PETAL[species];
  vec3 dim = other ? OTHER_SHADE[species] : SHADE[species];
  float late = vShow.z;
#ifdef MONO
  // (See MONO.) The petals' own gray (lighter, for one the pointer brought up), and how far toward the paper the
  // bloom has drawn.
  float glows = uTone.w * vOwn.x;            // (what the pointer brought up has a light of its own)
  float pale = mix(other ? GRAY_OTHER[species] : GRAY_PETAL[species], 1.0, 0.6 * glows);
  float away = farAt(vShow.y, vOwn.x);
#endif

  // Far off, a bloom is a mark or two in its colour.
  if (cells < 0.8) {
    vec2 off = gl_FragCoord.xy - vAt.zw;
    float r = max(vShow.w, 1.25);
    if (dot(off, off) > r * r) discard;
    float mark = (0.42 + 0.5 * smoothstep(0.25, 0.8, cells)) * vShow.x;
    PART(hazed(mix(lit, CORE[species], kind > 1.5 ? 0.0 : 0.18), vShow.y), mark, MARK[species], vec4(pale * mix(0.7, 1.0, mix(lightOn(vAxis, 0.0), 1.0, glows)), mark, away, 1.0))
    return;
  }

  if (kind > 1.5) {
    // A dome, lit from above, deeper in colour toward its crown: a button; pressed flat and of florets with
    // gaps between them, an umbel's plate.
    vec3 c = vAxis * len * 0.3 * FLAT[species];
    vec3 n;
    vec2 t = pressed(o - c, d, len, FLAT[species], n);
    if (t.x <= 0.0) discard;
    float glow = max(dot(n, MOON), 0.0);
    float crown = smoothstep(0.35, 0.95, dot(n, vAxis));
    float light = 0.32 + 0.68 * glow;
#ifdef MONO
    // (The light on it, less on its half away from the light, and how heavily it is struck.)
    float shine = mix(lightOn(n, 0.0) * leeOf((o - c + d * t.x) / len, vAxis), 1.0, glows);
    float heavy = dense(shine);
#endif
    if (GRAIN[species] > 0.5) {
      vec3 on = (o - c + d * t.x) / len;
      float floret = noise3(on * (7.0 + 5.0 * clamp(cells / 5.0, 0.0, 1.0)) + seed * 11.0);
      if (floret < 0.47) discard;
      // (Struck no harder than the third of its characters: a plate of : and %, where a button is o 0 @.)
      light = min((0.42 + 0.3 * glow) * (0.62 + 0.38 * smoothstep(0.47, 0.72, floret)) * (0.5 + 0.5 * open), 0.74);
#ifdef MONO
      heavy = min(heavy * (0.62 + 0.38 * smoothstep(0.47, 0.72, floret)) * (0.5 + 0.5 * open), 0.74);
#endif
      crown *= 0.3;
    }
    PART(hazed(mix(mix(dim, lit, glow), CORE[species], 0.55 * crown), vShow.y), light * vShow.x, CORE_SET[species], vec4(mix(pale, GRAY_HEART[species], 0.55 * crown) * shine, heavy * vShow.x, away, 1.0))
    return;
  }

  if (kind > 0.5) {
    // A clock: a ball of seeds, each a tuft, seen through to its far side; a small dark heart. A plume is the
    // same pressed flat, of softer marks.
    bool plume = FLAT[species] < 0.99;
    float flat_ = FLAT[species];
    vec3 c = vAxis * len * 0.92 * flat_;
    vec3 n1;
    vec2 t = pressed(o - c, d, len, flat_, n1);
    if (t.x <= 0.0) discard;
    vec2 core = ball(o - c, d, len * HEART[species]);
    if (core.x > 0.0) {
      PART(hazed(CORE[species], vShow.y), 0.6 * vShow.x, CORE_SET[species], vec4(GRAY_HEART[species] * 0.7, 0.2 * vShow.x, away, 0.0))
      return;
    }
    vec3 p1 = (o - c + d * t.x) / len, p2 = (o - c + d * t.y) / len;
    float grain = 5.5 + 3.5 * clamp(cells / 6.0, 0.0, 1.0);
    float thin_ = plume ? -0.04 : 0.0;
    float tufts = smoothstep(0.5 + thin_, 0.78 + thin_, noise3(p1 * grain + seed * 9.0)) + 0.55 * smoothstep(0.52 + thin_, 0.8 + thin_, noise3(p2 * grain + seed * 9.0 + 3.0));
    float through = (t.y - t.x) / (2.0 * len);          // 1 through its middle, 0 at its rim
    float light = clamp((plume ? 0.4 : 0.36) + 0.2 * (1.0 - through) + 0.7 * tufts, 0.0, 1.0) * (0.45 + 0.55 * open);
#ifdef MONO
    // (The light goes a little way round a ball of down; its half away from the light is in its own shade.)
    float shine = mix((uKey.w + (1.0 - uKey.w) * clamp((dot(n1, uKey.xyz) + 0.25) / 1.25, 0.0, 1.0)) * leeOf(p1, vAxis), 1.0, glows);
#endif
    PART(hazed(mix(dim, lit, clamp(tufts + 0.25, 0.0, 1.0)), vShow.y), light * vShow.x, MARK[species], vec4(pale * mix(0.75, 1.0, clamp(tufts + 0.25, 0.0, 1.0)) * shine, light * mix(0.4, 1.0, dense(shine)) * vShow.x, away, 1.0))
    return;
  }

  // Petals about a hub.
  float spread = mix(0.3, CUP[species], open * open * (3.0 - 2.0 * open));
  float cb = cos(spread), sb = sin(spread);
  float reach = len * (0.52 + 0.48 * open);
  vec2 ts = cone(o, d, cb);
  float heart = HEART[species] * len * (0.6 + 0.4 * open);
  vec2 th = ball(o - vAxis * heart * 0.55, d, max(heart, 0.9 * texel));
  float found = -1.0, shade = 1.0, seam = 0.0;
  vec3 q = vec3(0.0);
  vec2 on = vec2(0.0);
  for (int i = 0; i < 2; i++) {
    float t = i == 0 ? ts.x : ts.y;
    if (t <= 0.0) continue;
    vec3 at = o + d * t;
    if (dot(at, vAxis) * cb <= 0.0) continue;       // (the cone's other half)
    float s = length(at);
    if (petal(species, s, atan(dot(at, vOver), dot(at, vAcross)), reach, seed, sb, texel, shade, seam, on)) {
      found = t;
      q = at;
      break;
    }
  }
  if (th.x > 0.0 && open > 0.3 && (found < 0.0 || th.x < found)) {
    vec3 n = normalize(o - vAxis * heart * 0.55 + d * th.x);
    float glow = 0.55 + 0.45 * max(dot(n, MOON), 0.0);
#ifdef MONO
    // (A heart darker than its petals is in its bloom's own shade when the bloom is turned from the light, so that
    // it stays darker than petals that are in shade themselves; and a heart keeps a heavy character on its dark
    // side too: it is small.)
    float shine = lightOn(n, 0.0) * (GRAY_HEART[species] < pale ? mix(0.55, 1.0, smoothstep(0.2, 0.75, dot(vAxis, uKey.xyz))) : 1.0);
#endif
    PART(hazed(mix(DEEP[species], CORE[species], glow), vShow.y), (0.62 + 0.38 * glow) * vShow.x, CORE_SET[species], vec4(GRAY_HEART[species] * shine, mix(0.66, 1.0, dense(shine)) * vShow.x, away, 0.0))
    return;
  }
  if (found < 0.0) discard;
  // The petal's face, as the eye sees it: its inner side, or its back.
  vec3 radial = normalize(q - vAxis * dot(q, vAxis) + vAxis * 1e-5);
  vec3 outer = normalize(radial * cb - vAxis * sb);
  bool inside = dot(outer, d) > 0.0;
  float glow = max(dot(inside ? -outer : outer, MOON), 0.0);
  float light = (0.56 + 0.44 * glow) * shade * (inside ? 1.0 : 0.74);
  vec3 colour = mix(dim, lit, clamp(light * 1.08, 0.0, 1.0));
  light *= BRIGHT[species];
  if (open < 0.5 && !inside) colour = mix(STEM, colour, smoothstep(0.0, 0.5, open) * 0.7 + 0.3); // a bud is green outside
  vec2 runs = gl_FragCoord.xy - vAt.xy;
  float form = FORM[species];
  float set = form < 0.5 ? (seam > 0.5 ? raySet(runs) : SET_BROAD) : form > 2.5 ? starSet(runs) : raySet(runs);
  if (PETAL_SET[species] > 0.5) set = PETAL_SET[species];   // (a kind with characters of its own)
  if (seam > 0.5) { colour = mix(dim, lit, 0.35); light *= 0.8; }
#ifdef MONO
  // The petal's face turns outward along its length (see MONO, arch), from the cone's wall at its root: the light
  // on that face, or what of it shows through from behind; less down in the throat, and where the petal lies
  // under the next (along one of its edges near the heart; where two broad ones meet).
  float turned = spread - 0.5 * PI + uForm.x * on.x;
  vec3 face = normalize(vAxis * cos(turned) + radial * sin(turned));
  float shine = lightOn(inside ? face : -face, uForm.y) * mix(uLee.x, 1.0, smoothstep(-0.5, 0.0, dot(radial, uKey.xyz)));
  // (A hair has no face to turn from the light: it is lit half round whichever way it points.)
  if (form > 1.5 && form < 2.5) shine = mix(shine, 1.0, uForm.y * 0.6);
  shine = mix(shine, 1.0, glows) * mix(uForm.z, 1.0, smoothstep(0.05, 0.42, on.x));
  float under = uForm.w * smoothstep(0.45, 1.0, on.y) * (1.0 - smoothstep(0.3, 0.8, on.x));
  float own = pale * (1.0 - FADE[species] * on.x);
  if (open < 0.5 && !inside) own = mix(${float(GRAY.stem)}, own, smoothstep(0.0, 0.5, open) * 0.7 + 0.3);
  // (Where two broad petals meet, the stroke between them is kept, in a deep gray.)
  vec2 mono = seam > 0.5 ? vec2(own * shine * (1.0 - uForm.w), dense(shine)) : vec2(own * shine * (1.0 - under), dense(shine * (1.0 - under)));
#endif
  PART(hazed(colour, vShow.y), light * vShow.x, set, vec4(mono.x, mono.y * BRIGHT[species] * vShow.x, away, 1.0))
}

void main() {
  part();
  STRIKE(partColour, partLight, partSet, vShow.z, partMono);
}`;

/* The room about a near bloom (see MONO): its own outline, and so far
   about it, a little way behind it. Nothing is drawn in it, and nothing
   further off shows there. */
const ROOM_FRAGMENT = `#version 300 es
${SHARED}
out vec4 fragColor;
${HEAD_SHAPES}
void main() {
  int species = int(vHead.w + 0.5);
  float len = vHead.x, open = vHead.y, seed = vHead.z;
  float kind = KIND[species];
  vec3 o = uEye - vApex;
  vec3 d = normalize(vWorld - uEye);
  float texel = vShow.y / uScreen.z;
  float room = vOwn.y;
  bool there = false;
  vec3 n;
  if (kind > 1.5) there = pressed(o - vAxis * len * 0.3 * FLAT[species], d, len + room, FLAT[species], n).x > 0.0;
  else if (kind > 0.5) there = pressed(o - vAxis * len * 0.92 * FLAT[species], d, len + room, FLAT[species], n).x > 0.0;
  else {
    float spread = mix(0.3, CUP[species], open * open * (3.0 - 2.0 * open));
    float cb = cos(spread), sb = sin(spread);
    float reach = len * (0.52 + 0.48 * open);
    float heart = HEART[species] * len * (0.6 + 0.4 * open);
    there = open > 0.3 && ball(o - vAxis * heart * 0.55, d, max(heart, 0.9 * texel) + room).x > 0.0;
    vec2 ts = cone(o, d, cb);
    for (int i = 0; i < 2; i++) {
      float t = i == 0 ? ts.x : ts.y;
      if (there || t <= 0.0) continue;
      vec3 at = o + d * t;
      if (dot(at, vAxis) * cb <= 0.0) continue;
      // (As wide on the picture however the petal lies to the eye: so much wider along it, the more it is seen edge on.)
      vec3 radial = normalize(at - vAxis * dot(at, vAxis) + vAxis * 1e-5);
      float edgeOn = max(abs(dot(normalize(radial * cb - vAxis * sb), d)), 0.3);
      there = nearPetal(species, length(at), atan(dot(at, vOver), dot(at, vAcross)), reach, seed, sb, texel, room / edgeOn);
    }
  }
  if (!there) discard;
  fragColor = vec4(0.0);
}`;

/* And about a near stem: its own ribbon, so many characters wider to
   either side, a little way behind it. */
const LANE_VERTEX = `#version 300 es
${SHARED}
${PLANT}
void main() {
  int species = int(aKind.x + 0.5);
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  if (species >= HEADED) return;
  Plant p = plant();
  if (p.seen <= 0.0 || p.grown < 0.3) return;
  // (None far off, or once its colour has come.)
  float room = uRoom.x * mix(1.0, uRoom.w, brought()) * max(brought() * uKeep, 1.0 - smoothstep(uNear.x, uNear.y, p.depth)) * (1.0 - litAt(lateAt(p.depth) + 0.04));
  if (room <= 0.0) return;
  float s = float(gl_VertexID >> 1) / ${SEGMENTS}.0;
  float side = float(gl_VertexID & 1) * 2.0 - 1.0;
  vec3 at = stemAt(p.root, p.lean, p.stem, s);
  vec3 along = normalize(stemAt(p.root, p.lean, p.stem, min(s + 0.05, 1.0)) - stemAt(p.root, p.lean, p.stem, max(s - 0.05, 0.0)) + vec3(0.0, 1e-5, 0.0));
  vec3 across = normalize(cross(along, uEye - at));
  vec4 centre = uViewProj * vec4(at, 1.0);
  float texel = max(centre.w, ${float(NEAR)}) / uScreen.z;
  // (Under its own bloom it has none: the bloom has its own.)
  float half_ = (0.0035 + 0.045 * aPlace.w) * (1.0 - 0.45 * s) + room * uScreen.w * texel * (1.0 - smoothstep(0.72, 0.94, s));
  gl_Position = uViewProj * vec4(at + across * side * half_ + normalize(at - uEye) * uRoom.z, 1.0);
}`;

const BLANK_FRAGMENT = `#version 300 es
precision highp float;
out vec4 fragColor;
void main() { fragColor = vec4(0.0); }`;

/** A fragment shader as Mono's programs have it (see STRIKE). */
const inMono = (source) => source.replace("#version 300 es\n", "#version 300 es\n#define MONO 1\n");

/* The ground: points on it, one to a place of a fine lattice (worked out
   from the place's number alone), fewer further off; and among them, now
   and then, a speck of light adrift in the air. */
const GROUND_VERTEX = `#version 300 es
${SHARED}
uniform ivec2 uBase;    // the first place of the lattice in view
uniform int uColumns;   // places to a row of it
uniform float uApart;   // m between them

flat out vec4 vSpeck;   // how strongly it shows, its distance, its own random number, whether it is a speck of light

uint lattice(ivec2 p) {
  uvec2 q = uvec2(p + 1073741824);
  uint h = q.x * 2654435761u + q.y * 2246822519u;
  h = (h ^ (h >> 15u)) * 739982445u;
  h = (h ^ (h >> 12u)) * 695872825u;
  return h ^ (h >> 15u);
}

void main() {
  ivec2 place = uBase + ivec2(gl_InstanceID % uColumns, gl_InstanceID / uColumns);
  uint h = lattice(place);
  vec3 r = vec3(float(h & 1023u), float((h >> 10u) & 1023u), float((h >> 20u) & 1023u)) / 1023.0;
  float pick = hash1(r.x * 91.7 + r.y * 13.1);
  vec2 at = (vec2(place) + r.xy) * uApart - uTravel;
  bool light = pick > 0.9965;
  vec3 spot = vec3(at.x, 0.0, at.y);
  if (light) {
    // (It drifts in the air, round a small loop of its own.)
    spot += vec3(sin(uTime * 0.31 + r.z * 40.0) * 0.25, 0.25 + 0.85 * r.z + sin(uTime * 0.23 + r.x * 30.0) * 0.12, cos(uTime * 0.27 + r.y * 50.0) * 0.25);
  }
  float depth = length(spot - uEye);
  float show = seen(depth) * (light ? 1.0 : step(r.z, clamp(3.2 / depth, 0.0, 1.0)));
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  if (show <= 0.0) return;
  vec4 centre = uViewProj * vec4(spot, 1.0);
  if (centre.w < ${float(NEAR)}) return;
  float texel = centre.w / uScreen.z;
  float half_ = max(light ? 0.014 : 0.011, 0.62 * texel);
  vec2 corner = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2.0 - 1.0;
  gl_Position = uViewProj * vec4(spot + (uRight * corner.x + uUp * (corner.y + (light ? 0.0 : 1.0))) * half_, 1.0);
  vSpeck = vec4(show, depth, pick * 7.0 + r.z, light ? 1.0 : 0.0);
}`;

const GROUND_FRAGMENT = `#version 300 es
${SHARED}
${STRIKE}
flat in vec4 vSpeck;
const vec3 GROUND = ${vec3(TINT.ground[0])};
const vec3 GROUND_DARK = ${vec3(TINT.ground[1])};
const vec3 SPECK = ${vec3(TINT.speck)};

void main() {
  float own = fract(vSpeck.z);
  if (vSpeck.w > 0.5) {
    float blink = 0.5 + 0.5 * sin(uTime * (0.7 + own) + own * 40.0);
    float spark = (0.35 + 0.65 * blink) * vSpeck.x * uAmplitude;
    STRIKE(SPECK, spark, SET_SPECK, 0.0, vec4(${float(GRAY.speck)}, spark, 0.0, 1.0));
    return;
  }
  // (The ground shows before anything has grown on it: the intro's line is made of it.)
  float soil = (0.26 + 0.34 * own) * vSpeck.x;
  STRIKE(hazed(mix(GROUND_DARK, GROUND, own), vSpeck.y), soil, SET_GROUND, lateAt(vSpeck.y) + 0.14, vec4(mix(${float(GRAY.ground[1] * 0.9)}, ${float(GRAY.ground[0] * 0.9)}, own), soil, farAt(vSpeck.y, 0.0), 0.5));
}`;

/* The mist: the glow the photograph has in its hollow, here at the far
   end of the field, where the camera is headed. A band along the horizon,
   brightest ahead, drifting. */
const MIST_FRAGMENT = `#version 300 es
${SHARED}
${STRIKE}
uniform vec2 uLens;  // half the picture's width and height, at a distance of 1

void main() {
  vec2 n = gl_FragCoord.xy / uScreen.xy * 2.0 - 1.0;
  vec3 d = normalize(uForward + uRight * n.x * uLens.x + uUp * n.y * uLens.y);
  float rise = asin(clamp(d.y, -1.0, 1.0));
  float bearing = atan(d.x, d.z);
  float glow = exp(-bearing * bearing / 0.36);
  float tall = 0.04 + 0.075 * glow;
  float band = exp(-(rise - 0.01) * (rise - 0.01) / (tall * tall));
  float drift = 0.62 + 0.38 * sin(bearing * 9.0 + uTime * 0.11) * sin(rise * 55.0 - uTime * 0.07 + bearing * 3.0);
  float light = band * (0.2 + 0.62 * glow) * drift * uAmplitude;
  STRIKE(mix(MIST_DEEP, MIST, glow), light, SET_MIST, 0.0, vec4(mix(${float(GRAY.mist[1])}, ${float(GRAY.mist[0])}, glow), light, 0.5 * uSoft.z, 0.5));
}`;

/* Numbers for a place: the same every time for the same place. */
function hash(i, j, k) {
  let h = Math.imul(i, 0x27d4eb2d) ^ Math.imul(j, 0x165667b1) ^ Math.imul(k, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/* A number that drifts smoothly over the ground (0-1). */
function drift(x, z, k) {
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx = x - ix, fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx), uz = fz * fz * (3 - 2 * fz);
  const a = hash(ix, iz, k), b = hash(ix + 1, iz, k), c = hash(ix, iz + 1, k), d = hash(ix + 1, iz + 1, k);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

/* A place of a lattice (the places flowers are rooted at, or the plots), as one number: its key in the maps of
   what is planted and of the clusters. */
const keyOf = (i, j) => (i + 32768) * 131072 + (j + 65536);

/* The camera (Topography's). */
function orient(yaw, pitch) {
  const cp = Math.cos(pitch);
  const f = [Math.sin(yaw) * cp, -Math.sin(pitch), Math.cos(yaw) * cp];
  const r = [Math.cos(yaw), 0, -Math.sin(yaw)];
  return { f, r, u: cross(f, r) };
}
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a) => { const n = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / n, a[1] / n, a[2] / n]; };
const lens = (aspect, least) => clamp(0.4877 / aspect, least, 0.6); // (`least`: the lens a wide band is seen through)

function viewProjection({ eye, f, r, u }, aspect, wide, out) {
  const t = 1 / wide;
  const nf = 1 / (NEAR - FAR);
  const view = [
    r[0], u[0], -f[0], 0,
    r[1], u[1], -f[1], 0,
    r[2], u[2], -f[2], 0,
    -dot(r, eye), -dot(u, eye), dot(f, eye), 1,
  ];
  const projection = [t / aspect, 0, 0, 0, 0, t, 0, 0, 0, 0, (FAR + NEAR) * nf, -1, 0, 0, 2 * FAR * NEAR * nf, 0];
  for (let c = 0; c < 4; c++) {
    for (let row = 0; row < 4; row++) {
      let sum = 0;
      for (let k = 0; k < 4; k++) sum += projection[k * 4 + row] * view[c * 4 + k];
      out[c * 4 + row] = sum;
    }
  }
  return out;
}

const FLOATS = 16; // numbers to a flower, as the shaders are handed it (see put)

/** The flower field, as one of the band's backgrounds (see js/background.js). */
export function mount(container, { canvas, theme = "dark", still = false, dense = true, onError, frames, typed, palette = "color" } = {}) {
  const range = dense ? RANGE.dense : RANGE.light;
  const thin = dense ? THIN.dense : THIN.light;
  let page = PAGE[theme] || PAGE.dark; // the paper it is typed on (Mono's grays are struck for it)
  const look = createGlide({ ...SHOTS.line, amplitude: 0, opacity: 0 }, RATE);
  let framed = "line"; // the framing the page last asked for
  const pointer = { x: 0, y: 0, inside: false };
  const steer = { yaw: 0, velocity: 0, to: 0 }; // the camera's turn about the middle of its view (rad), how fast it is turning, and where it is headed
  const lit = { now: palette === "mono" ? 0 : 1, goal: palette === "mono" ? 0 : 1, pace: 0 };
  const matrix = new Float32Array(16);
  const gustData = new Float32Array(GUST.count * 4);
  const windData = new Float32Array(GUST.count * 4);
  let clock = 0;        // s the field has been alive
  let travel = DRIFT.from; // m along its path the camera is
  let pace = 1;         // of its drift: less while a gust blows
  let spot = null;      // the ground under the pointer: { x, z }, in the field's own places
  let trail = null;     // where it was a frame ago, while the pointer stays on the band
  let owed = 0;         // flowers due along the pointer's way,
  let due = 0;          // and where it is, by how long it has been there
  let about = null;     // where the pointer has lately been: { x, z }, the place it is about
  let dwell = 0;        // how long it has been about that place (s)
  let since = 0;        // when it came to be (the waves are counted from then)
  const strain = { kind: 0, left: 0 }; // the kind the pointer is bringing up just now, and how much longer (m)
  let dirty = true;     // the picture is out of date (reduced motion draws only then)

  /* The flowers. Those that stand at rest are the same every time for
     the same place and the same signature (a project's: see set): a
     place's is worked out the first time it comes into reach, and kept.
     `leaving`: those of the signature before, on their way back into the
     soil, as { flower, born, dies, pace } (the flower as it stood, and
     the times it goes by now); `grown`: those the pointer has brought up;
     `gusts`: the gusts still blowing, as { x, z, at, wx, wz }. */
  const planted = new Map();
  let leaving = [];
  const grown = [];
  const gusts = [];
  const plots = new Map(); // the clusters worked out so far, by plot
  let signature = { salt: 0, bias: COMPANIES.map(() => 1), since: -1e6 };
  let region = null;    // the stretch of ground the buffer holds: { i0, i1, j0, j1 }
  let stale = true;     // the buffer of those at rest is out of date
  let staleGrown = true;
  const counts = { rest: 0, grown: 0 };
  let made = 0;         // flowers the pointer has brought up so far

  /* GL resources, rebuilt if the context is lost and restored. The field
     is drawn by one of two sets of programs (see STRIKE). Color's are as
     they were before Mono had a light of its own, with nothing of Mono in
     them: a visitor in Color waits for no more than before. Mono's draw
     Mono and the change between the two. Each is built when its palette
     is first asked for: the one the field starts in before the field is
     ready, the other when it is chosen, or in an idle moment once the
     field is up, so that the change does not wait for it. A third set,
     the two programs that give near things their room in Mono (see MONO),
     is built behind Mono's, and the picture does not wait for it: it is
     drawn without until they are there. Each as { programs, state }:
     "building", "ready", or "failed". */
  const sets = { color: null, mono: null, room: null };
  let shownOnce = false; // a picture has been drawn
  let spare = false;     // the set the field did not start in has been seen to
  let released = false;
  let rest = null;      // { buffer, strands, heads }: the flowers at rest, and the two ways their numbers are read
  let extra = null;     // the same for those the pointer brought up
  let plain = null;     // (for what needs no attributes)
  let data = new Float32Array(FLOATS * 1024);

  const stage = createStage(container, {
    canvas,
    onError,
    frames,
    typed,
    // (The picture is numbers as well as colours: nothing may blend them.)
    attributes: { depth: true, antialias: false, premultipliedAlpha: false },
    ratio: () => Math.min(window.devicePixelRatio || 1, 1.5),
    resize() {
      dirty = true;
      // (The landscape is the one this band has room for.)
      if (framed === "landscape") look.to(framing(framed), { settle: still });
    },
    restore: init,
    draw: frame,
  });
  const { gl, size } = stage;
  const surface = stage.canvas;

  function init() {
    sets.color = sets.mono = sets.room = null;
    spare = false;
    build(lit.goal < 1 || lit.now < 1 ? "mono" : "color");
    const hold = () => {
      const buffer = gl.createBuffer();
      const reading = (every) => {
        const vao = gl.createVertexArray();
        gl.bindVertexArray(vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        for (let at = 0; at < 4; at++) {
          gl.enableVertexAttribArray(at);
          gl.vertexAttribPointer(at, 4, gl.FLOAT, false, FLOATS * 4, at * 16);
          gl.vertexAttribDivisor(at, every);
        }
        return vao;
      };
      const strands = reading(STRANDS), heads = reading(1);
      gl.bindVertexArray(null);
      return { buffer, strands, heads };
    };
    rest = hold();
    extra = hold();
    plain = gl.createVertexArray();
    stale = staleGrown = dirty = true;
  }

  /** Starts building a set of programs, if it has not been. */
  function build(which) {
    if (sets[which] || released) return;
    sets[which] = {
      state: "building",
      programs: createPrograms(gl, which === "mono" ? {
        strand: [STRAND_VERTEX, inMono(STRAND_FRAGMENT)],
        head: [HEAD_VERTEX, inMono(HEAD_FRAGMENT)],
        ground: [GROUND_VERTEX, inMono(GROUND_FRAGMENT)],
        mist: [FULLSCREEN, inMono(MIST_FRAGMENT)],
      } : which === "room" ? {
        lane: [LANE_VERTEX, BLANK_FRAGMENT],
        room: [headVertex(true), ROOM_FRAGMENT],
      } : {
        strand: [STRAND_VERTEX, STRAND_FRAGMENT],
        head: [HEAD_VERTEX, HEAD_FRAGMENT],
        ground: [GROUND_VERTEX, GROUND_FRAGMENT],
        mist: [FULLSCREEN, MIST_FRAGMENT],
      }),
    };
    // (Behind Mono's own, so that they are built after them.)
    if (which === "mono") build("room");
  }

  /** Whether a set is built. If Color's cannot be, the field cannot (it
      throws, and the page falls back). If Mono's cannot be, Mono is left
      to Color's, which draw it in the colours' own grays, as it was
      before it had any of its own; if the room's cannot, Mono does
      without room. Once a set is built the picture is drawn again: a
      still one would otherwise stay as it was. */
  function ready(which) {
    const set = sets[which];
    if (!set || set.state !== "building") return set?.state === "ready";
    if (which === "color") {
      if (!set.programs.ready()) return false;
    } else {
      try {
        if (!set.programs.ready()) return false;
      } catch {
        set.programs.dispose();
        set.state = "failed";
        if (which === "mono") build("color");
        return false;
      }
    }
    set.state = "ready";
    dirty = true;
    return true;
  }

  /** The set the field is drawn by, the palette standing so far toward
      Color (0 grays, 1 colours): Mono's for Mono and for a change of
      palette; Color's for Color (or Mono's, until Color's are built: in
      Color the two draw the same). None: what it needs is not built yet. */
  function drawnBy(shown) {
    if (shown < 1) return ready("mono") ? "mono" : sets.mono?.state === "failed" && ready("color") ? "color" : null;
    return ready("color") ? "color" : ready("mono") ? "mono" : null;
  }

  /* --- The camera. */

  // A framing's numbers on this band (see ROOM).
  function framing(shot) {
    if (shot !== "landscape") return SHOTS[shot];
    const roomy = smooth(ROOM.span[0], ROOM.span[1], Math.min(size.h, size.w * ROOM.narrow));
    const fit = (key) => CLOSE[key] + (SHOTS.landscape[key] - CLOSE[key]) * roomy;
    return { pitch: fit("pitch"), height: fit("height"), lens: fit("lens") };
  }

  // The lens: the framing's own on a wide band, wider on a tall one (a
  // phone's), where the camera also looks down by as much as the lens has
  // opened (as Topography's does), once it is up off the ground.
  const wide = () => lens(size.w / size.h, look.now.lens);
  const stoop = () => (Math.atan(wide()) - Math.atan(look.now.lens)) * clamp(look.now.height / SHOTS.landscape.height, 0, 1);

  /** The camera as it is now: its place (over the origin, or as far to
      the side of it as its turn about the middle of its view has taken
      it: the ground travels under it) and its axes. It is always level. */
  function camera() {
    const pitch = Math.min((look.now.pitch * Math.PI) / 180 + stoop(), Math.PI / 2 - 1e-3);
    const height = Math.max(look.now.height, 0.004);
    // (Seen from straight above there is no heading to turn: there it only shifts aside.)
    const level = 1 - smooth(0.75, 0.95, Math.sin(pitch));
    const heading = steer.yaw * level;
    // How far ahead the spot it turns about is (nothing, while the camera is still down on the ground).
    const ahead = (STEER.least + (STEER.pivot - STEER.least) * level) * smooth(0.5, 1.3, height);
    return { eye: [-Math.sin(steer.yaw) * ahead, height, ahead * (1 - Math.cos(steer.yaw))], ...orient(heading, pitch) };
  }

  function rayDirection(cam, nx, ny) {
    const aspect = size.w / size.h;
    const t = wide();
    return unit([0, 1, 2].map((i) => cam.f[i] + cam.r[i] * nx * t * aspect + cam.u[i] * ny * t));
  }

  /** The ground under screen point (nx, ny) (-1 to 1), about the camera's
      place: no further from the eye's own spot than `most` m (a ray that
      never comes down, or comes down past that, is taken to there). */
  function groundAt(cam, nx, ny, most = STEER.reach) {
    const d = rayDirection(cam, nx, ny);
    const flat = Math.hypot(d[0], d[2]);
    const t = d[1] < -1e-5 ? cam.eye[1] / -d[1] : Infinity;
    const far = t * flat <= most ? t : most / (flat || 1);
    return { x: cam.eye[0] + d[0] * far, z: cam.eye[2] + d[2] * far };
  }

  /** The spot of the field's ground (its own places) over which the
      pointer at (x, y) of the band is on something `high` m up, as far as
      GROW.aim has it so: the ground it is over itself at 0; at 1 the spot
      from which a stem that high comes up to it. */
  function under(cam, x, y, high) {
    const here = groundAt(cam, (x / size.w) * 2 - 1, 1 - (y / size.h) * 2);
    const up = clamp((GROW.aim * high) / cam.eye[1], 0, 0.85);
    return { x: here.x + (cam.eye[0] - here.x) * up, z: here.z + (cam.eye[2] - here.z) * up + travel };
  }

  /** The stretch of ground in view, about the camera's place: { minX, maxX, minZ, maxZ }. */
  function footprint(cam) {
    const box = { minX: -0.9, maxX: 0.9, minZ: -0.9, maxZ: 0.9 };
    for (const nx of [-1.12, 0, 1.12]) {
      for (const ny of [-1.5, 1.12]) {
        const { x, z } = groundAt(cam, nx, ny, range);
        box.minX = Math.min(box.minX, x);
        box.maxX = Math.max(box.maxX, x);
        box.minZ = Math.min(box.minZ, z);
        box.maxZ = Math.max(box.maxZ, z);
      }
    }
    return box;
  }

  /* --- The flowers. */

  /** The cluster of plot (ci, cj) of the clusters' lattice, for the
      signature in force, or null where there is none: the same every
      time. An ellipse, turned its own way. */
  function plot(ci, cj) {
    const key = keyOf(ci, cj);
    let found = plots.get(key);
    if (found !== undefined) return found;
    const rnd = (k) => hash(ci, cj, k * 6151 + 977 + signature.salt);
    found = null;
    if (rnd(0) < BARE.clusters) {
      const x = (ci + 0.15 + 0.7 * rnd(1)) * PLOT, z = (cj + 0.15 + 0.7 * rnd(2)) * PLOT;
      // (The tall companies keep to the sides of the camera's path, from just beside it; the low ones grow on it too.)
      const aside = smooth(PATH - 0.05, PATH + 0.55, Math.abs(x));
      let total = 0;
      const weights = COMPANIES.map((c, k) => {
        const w = c.share * signature.bias[k] * (c.flank ? 0.1 + 1.6 * aside : 1.2 - 0.55 * aside);
        total += w;
        return w;
      });
      let pick = rnd(3) * total, company = 0;
      while (company < COMPANIES.length - 1 && pick > weights[company]) pick -= weights[company++];
      const c = COMPANIES[company];
      const turn = rnd(5) * Math.PI;
      found = { x, z, company, reach: c.reach[0] + (c.reach[1] - c.reach[0]) * rnd(4), cos: Math.cos(turn), sin: Math.sin(turn), round: c.round + (1 - c.round) * rnd(6), fill: c.fill * (0.8 + 0.4 * rnd(7)) };
    }
    if (plots.size > 20000) plots.clear();
    plots.set(key, found);
    return found;
  }

  /** The cluster a spot of ground is in, and how deep in it (0 at its
      edge, 1 at its middle): { plot, deep }; outside every cluster, the
      nearest one and how far out (deep < 0). */
  function clusterAt(x, z) {
    const ci = Math.floor(x / PLOT), cj = Math.floor(z / PLOT);
    // (Its edge is ragged: nearer here, further there.)
    const ragged = 1 + 0.5 * (drift(x * 1.9 + 7.3, z * 1.9 - 2.1, 53) - 0.5);
    let best = null, deep = -Infinity;
    for (let dj = -1; dj <= 1; dj++) {
      for (let di = -1; di <= 1; di++) {
        const p = plot(ci + di, cj + dj);
        if (!p) continue;
        const dx = x - p.x, dz = z - p.z;
        const u = dx * p.cos + dz * p.sin, v = (dz * p.cos - dx * p.sin) / p.round;
        const d = 1 - (Math.hypot(u, v) * ragged) / p.reach;
        if (d > deep) { deep = d; best = p; }
      }
    }
    return { plot: best, deep };
  }

  /** One of a list of [kind, share], by a number from 0 to 1. */
  function oneOf(list, pick) {
    let total = 0;
    for (const [, share] of list) total += share;
    let left = pick * total;
    for (const [name, share] of list) {
      if (left <= share) return KIND[name];
      left -= share;
    }
    return KIND[list[list.length - 1][0]];
  }

  /** What is rooted at place (i, j) of the lattice, for the signature in
      force: a list of flowers (a spray is several heads from one root),
      or null where the ground is bare: the same every time. */
  function plantAt(i, j) {
    const rnd = (k) => hash(i, j, k * 7919 + signature.salt);
    const x = (i + 0.12 + 0.76 * rnd(1)) * PITCH, z = (j + 0.12 + 0.76 * rnd(2)) * PITCH;
    const { plot: cluster, deep } = clusterAt(x, z);
    let species;
    if (cluster && deep > 0) {
      // In a cluster: most of its places planted at its middle, fewer toward its edge.
      if (rnd(0) > cluster.fill * (0.3 + 0.7 * smooth(0, 0.5, deep))) return null;
      species = oneOf(COMPANIES[cluster.company].kinds, rnd(3));
    } else {
      if (rnd(0) > BARE.open) return null;
      species = oneOf(OPEN, rnd(3));
    }
    // The camera's own path is kept clear of the tall kinds.
    if (SPECIES[species].high && Math.abs(x) < PATH) species = [KIND.star, KIND.anemone, KIND.oxeye, KIND.aster][Math.floor(rnd(5) * 4)];
    const state = rnd(6) < 0.1 ? 0.5 + 0.12 * rnd(7) : rnd(6) < 0.2 ? 0.74 + 0.16 * rnd(7) : 1;
    return species === KIND.spray ? spray(x, z, rnd, { grown: state }) : [make(species, x, z, rnd, { grown: state })];
  }

  /** A spray: several small heads on thin stems that spread from one root. */
  function spray(x, z, rnd, life) {
    const heads = SPRAY[0] + Math.floor(rnd(20) * (SPRAY[1] - SPRAY[0] + 1));
    const round = rnd(21) * 2 * Math.PI;
    return Array.from({ length: heads }, (_, n) => {
      const own = (k) => rnd(k + 40 * (n + 1));
      const flower = make(KIND.spray, x + 0.02 * Math.cos(round + n * 2.4), z + 0.02 * Math.sin(round + n * 2.4), own, life);
      // (Each leans its own way out, the tallest least.)
      const way = round + n * 2.39996 + 0.5 * own(13), by = SPECIES[KIND.spray].lean * (0.35 + 0.65 * own(12)) * (n === 0 ? 0.3 : 1);
      flower.leanX = by * Math.cos(way);
      flower.leanZ = by * Math.sin(way);
      if (n === 0) flower.tall = Math.max(flower.tall, SPECIES[KIND.spray].tall[0] + 0.7 * (SPECIES[KIND.spray].tall[1] - SPECIES[KIND.spray].tall[0]));
      return flower;
    });
  }

  /** A flower of a species rooted at (x, z): its own numbers drawn from `rnd`. */
  function make(species, x, z, rnd, { grown: state = 1, born = -1e6, pace: takes = 1 } = {}) {
    const s = SPECIES[species];
    const between = ([lo, hi], k) => lo + (hi - lo) * rnd(k);
    const lean = s.lean * rnd(12), way = rnd(13) * 2 * Math.PI;
    return {
      species, x, z,
      tall: between(s.tall, 8),
      large: between(s.large, 9),
      seed: rnd(4),
      // Blooms face the light, which is behind the camera: toward it, give or take what their kind does.
      yaw: -Math.PI / 2 + (rnd(10) - 0.5) * s.face,
      tilt: between(s.tilt, 11),
      leanX: lean * Math.cos(way), leanZ: lean * Math.sin(way),
      born, dies: 1e6, pace: takes, grown: state,
      turn: rnd(14), far: rnd(15),
    };
  }

  /** A flower's numbers, as the shaders read them (one by one, with no list made for each). One on its way
      out is given the times it goes by (see resign). */
  function put(f, at, born = f.born, dies = f.dies, takes = f.pace) {
    const d = data, o = at * FLOATS;
    d[o] = f.x; d[o + 1] = f.z; d[o + 2] = f.tall; d[o + 3] = f.large;
    d[o + 4] = f.species; d[o + 5] = f.seed; d[o + 6] = f.yaw; d[o + 7] = f.tilt;
    d[o + 8] = born; d[o + 9] = dies; d[o + 10] = takes; d[o + 11] = f.grown;
    d[o + 12] = f.leanX; d[o + 13] = f.leanZ; d[o + 14] = f.turn; d[o + 15] = f.far;
  }

  function reserve(count) {
    if (count * FLOATS <= data.length) return;
    const larger = new Float32Array(Math.ceil((count * FLOATS * 1.5) / FLOATS) * FLOATS);
    larger.set(data);
    data = larger;
  }

  /** Fills the buffer with the flowers at rest over the stretch of ground
      in view (with room to spare, so that it lasts a while), and those on
      their way out. */
  function replant(box) {
    const pad = 1.3;
    const i0 = Math.floor((box.minX - pad) / PITCH), i1 = Math.ceil((box.maxX + pad) / PITCH);
    const j0 = Math.floor((box.minZ + travel - pad) / PITCH), j1 = Math.ceil((box.maxZ + travel + pad) / PITCH);
    region = { i0, i1, j0, j1 };
    // (Past so many places the planting starts again from this stretch. What of it is planted already is kept:
    // it is what planting it again would give, and is put back in the order planting it would be.)
    let kept = null;
    if (planted.size > 60000) {
      kept = new Map();
      for (let j = j0; j <= j1; j++) {
        for (let i = i0; i <= i1; i++) {
          const key = keyOf(i, j), here = planted.get(key);
          if (here !== undefined) kept.set(key, here);
        }
      }
      planted.clear();
    }
    let count = 0;
    const space = (more) => { if ((count + more) * FLOATS > data.length) reserve(count + more + 2048); };
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const key = keyOf(i, j);
        let here = planted.get(key);
        if (here === undefined) {
          here = kept?.get(key);
          if (here === undefined) {
            here = plantAt(i, j);
            for (const flower of here || []) {
              flower.born = signature.since + (signature.since > -1e5 ? 0.45 * flower.turn : 0);
              if (signature.since > -1e5) flower.pace = 0.55;
            }
          }
          planted.set(key, here);
        }
        if (!here) continue;
        space(here.length);
        for (const flower of here) {
          // (One that would not show from anywhere it could be seen from before the next planting is left out.)
          const away = Math.hypot(flower.x, flower.z - travel) - pad - 0.6;
          if (away > thin / Math.max(flower.far, 1e-3) ** 0.7 || away > range) continue;
          put(flower, count++);
        }
      }
    }
    leaving = leaving.filter((going) => clock < going.dies + GROW.wither + 0.1);
    space(leaving.length);
    for (const going of leaving) put(going.flower, count++, going.born, going.dies, going.pace);
    gl.bindBuffer(gl.ARRAY_BUFFER, rest.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, count * FLOATS), gl.DYNAMIC_DRAW);
    counts.rest = count;
    stale = false;
  }

  function regrow() {
    reserve(grown.length);
    grown.forEach((flower, at) => put(flower, at));
    gl.bindBuffer(gl.ARRAY_BUFFER, extra.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, grown.length * FLOATS), gl.DYNAMIC_DRAW);
    counts.grown = grown.length;
    staleGrown = false;
  }

  /** A project's signature (the page's `seed`): another planting. The
      flowers that stand go back into the soil and the new ones come up,
      each in its own turn; `jump`: at once. */
  function resign(seed, jump) {
    const salt = Math.round(seed[0] * 1000) * 7919 + Math.round(seed[1] * 1000) * 104729;
    if (salt === signature.salt) return;
    if (!jump) {
      // (Only those in the stretch of ground the buffer holds are worth seeing off: those still going first, then
      // those that stood, each with the times it goes by.)
      const near = (z) => Math.abs(z - travel) < range + 2;
      leaving = leaving.filter((going) => near(going.flower.z));
      for (const here of planted.values()) {
        if (!here || !region) continue;
        for (const flower of here) if (near(flower.z)) leaving.push({ flower, born: flower.born, dies: clock + 0.3 * flower.turn, pace: 0.5 });
      }
    } else leaving = [];
    planted.clear();
    plots.clear();
    signature = {
      salt,
      // Each signature has its own mix of the companies.
      bias: COMPANIES.map((_, k) => (salt ? 0.35 + 1.9 * hash(k, salt, 77) : 1)),
      since: jump ? -1e6 : clock,
    };
    stale = true;
  }

  /* A flower's growth and lean, as the shaders work them out (see PLANT):
     for the readout, and for whoever wants to check them. */
  function grownOf(f) {
    const up = ease((clock - f.born) / Math.max(f.pace, 0.01));
    const gone = ease((clock - f.dies) / Math.min(GROW.wither, 1.6 * Math.max(f.pace, 0.3)));
    return f.grown * up * (1 - gone) * smooth(f.turn * 0.6, f.turn * 0.6 + 0.4, look.now.amplitude);
  }

  function gustAt(f) {
    let lx = 0, lz = 0;
    const high = clamp(f.tall / 0.85, 0, 1);
    for (const g of gusts) {
      const ox = f.x - g.x, oz = f.z - g.z;
      const reach = 1 - smooth(0.5, 1, Math.hypot(ox, oz) / GUST.reach);
      if (reach <= 0) continue;
      const t = clock - g.at - (((ox * g.wx + oz * g.wz) / GUST.reach) * 0.5 + 0.5) * GUST.sweep;
      if (t <= 0) continue;
      const over = Math.min(t / GUST.rise, 1);
      const back = t - GUST.rise - GUST.hold;
      const freq = GUST.freq * (1.18 - 0.36 * high);
      const spring = back <= 0 ? 1 : Math.exp(-GUST.damp * back) * (Math.cos(freq * back) + (GUST.damp / freq) * Math.sin(freq * back));
      const by = GUST.lean * reach * (1 - 0.5 * GUST.taller + GUST.taller * high) * (1 - (1 - over) * (1 - over)) * spring;
      lx += g.wx * by;
      lz += g.wz * by;
    }
    const aside = (f.seed - 0.5) * 0.5;
    return [lx * Math.cos(aside) - lz * Math.sin(aside), lx * Math.sin(aside) + lz * Math.cos(aside)];
  }

  /** How far out from the place the pointer is about its patch reaches by now. */
  const patch = () => GROW.spread[0] + (GROW.spread[1] - GROW.spread[0]) * smooth(0, GROW.full, dwell);

  /** Brings flowers up under the pointer: a light trail along its way
      since the frame before, more where it lingers, and where it stays a
      patch that fills out in waves (see GROW); and sees those it has left
      back into the soil. */
  function tend(dt) {
    const pointing = pointer.inside && !still && !!spot;
    if (pointing) {
      const arrived = !trail;
      const from = trail || spot;
      const dx = spot.x - from.x, dz = spot.z - from.z, moved = Math.hypot(dx, dz);
      // How long it has been about this place: kept by where it has lately been, lost as that moves off.
      if (arrived || moved >= GROW.jump) {
        about = { x: spot.x, z: spot.z };
        dwell = 0;
        since = clock;
        owed = 0;
        due = 2; // (it has just come: two flowers come up at once)
      }
      // (It follows the pointer in a third of a second, and never trails further behind it than a hand moves
      // by itself: so a sweep takes it along, and where the sweep stops it is there at once.)
      const before = [about.x, about.z];
      const behind = Math.hypot(spot.x - about.x, spot.z - about.z);
      if (behind > GROW.hold) {
        about.x = spot.x + ((about.x - spot.x) * GROW.hold) / behind;
        about.z = spot.z + ((about.z - spot.z) * GROW.hold) / behind;
      }
      const follow = 1 - Math.exp(-dt / 0.3);
      about.x += (spot.x - about.x) * follow;
      about.z += (spot.z - about.z) * follow;
      dwell = dwell * Math.exp(-Math.hypot(about.x - before[0], about.z - before[1]) / GROW.hold) + dt;
      if (dwell < 0.75 * GROW.wave) since = clock - dwell;
      // Along its way: a light trail, however fast it goes.
      if (!arrived && moved < GROW.jump) {
        owed += moved * GROW.along;
        while (owed >= 1) {
          owed -= 1;
          const u = hash(made, 31, 7);
          sprout(from.x + dx * u, from.z + dz * u, GROW.reach, GROW.soon * (1 - u) * 0.5, false);
        }
      }
      trail = { x: spot.x, z: spot.z };
      // (The run of a kind: it lasts so far along the pointer's way, or so long where it stays.)
      strain.left -= (moved < GROW.jump ? moved : 0) + BROUGHT.pace * dt;
      if (strain.left <= 0) {
        strain.kind = oneOf(BROUGHT.kinds, hash(made, 41, 9));
        strain.left = BROUGHT.run[0] + (BROUGHT.run[1] - BROUGHT.run[0]) * hash(made, 43, 9);
      }
      // Where it is: more, the longer it has been there; in waves once it stays.
      due = Math.min(due + GROW.rate * smooth(0.05, 0.35, dwell) * dt, 5);
      const reach = patch();
      const staying = dwell >= 0.75 * GROW.wave;
      while (due >= 1) {
        due -= 1;
        // (The next wave: stems that are due come up together, then nothing until the wave after.)
        const late = staying ? GROW.wave - ((clock - since) % GROW.wave) + GROW.stagger * hash(made, 37, 5) : 0;
        // (No room left for one: the patch is as full as it gets, until it reaches further out.)
        if (!sprout(spot.x, spot.z, reach, late, true)) {
          due = Math.min(due, 0.5);
          break;
        }
      }
      // What stands in the patch stays while the pointer does; and with `rests`, all the pointer has brought
      // up is as if it had only just left it, for as long as it stays where it is.
      const waits = GROW.rests && dwell >= 0.6 * GROW.wave;
      for (const f of grown) {
        if (waits || Math.hypot(f.meant[0] - about.x, f.meant[1] - about.z) <= reach * 1.1 + 0.06) f.away = 0;
        else f.away += dt;
      }
    } else {
      trail = null;
      about = null;
      owed = due = dwell = 0;
      for (const f of grown) f.away += dt;
    }
    // The oldest go early where there are too many.
    for (let k = 0, over = grown.length - GROW.cap; over > 0 && k < grown.length; k++) {
      if (grown[k].dies < 1e5) continue;
      grown[k].dies = clock;
      staleGrown = true;
      over--;
    }
    for (let k = grown.length - 1; k >= 0; k--) {
      const f = grown[k];
      if (f.dies > 1e5 && f.away > f.stays) {
        f.dies = clock;
        staleGrown = true;
      }
      // (Gone back into the soil, or passed behind the camera.)
      if (clock > f.dies + GROW.wither + 0.1 || f.z - travel < -2.5) {
        grown.splice(k, 1);
        staleGrown = true;
      }
    }
  }

  /** Whether there is room for one more flower, meant for the spot
      (mx, mz): none the pointer brought up is meant for a spot too near
      that (see GROW.apart, GROW.clear), and none that stood there before
      is rooted within GROW.near m of its root. */
  function room(flower, mx, mz) {
    for (const f of grown) {
      if (f.dies < 1e5) continue;
      const least = Math.max(GROW.apart, GROW.clear * (f.large + flower.large));
      const dx = f.meant[0] - mx, dz = f.meant[1] - mz;
      if (dx * dx + dz * dz < least * least) return false;
    }
    const x = flower.x, z = flower.z;
    const i = Math.floor(x / PITCH), j = Math.floor(z / PITCH);
    for (let dj = -1; dj <= 1; dj++) {
      for (let di = -1; di <= 1; di++) {
        for (const f of planted.get(keyOf(i + di, j + dj)) || []) {
          if (f.species >= HEADED) continue;
          const dx = f.x - x, dz = f.z - z;
          if (dx * dx + dz * dz < GROW.near * GROW.near) return false;
        }
      }
    }
    return true;
  }

  /** One more flower by (cx, cz), a spot of the pointer's way over the
      ground: meant for a spot within `reach` m of it (in a patch,
      anywhere in it; on a trail, most likely close to the way), rooted
      where GROW.aim has it, where there is room; it starts `late` s from
      now, or a little after. Whether one came up. */
  function sprout(cx, cz, reach, late, spreading) {
    const n = ++made;
    const rnd = (k) => hash(n, 7001, k);
    const cam = camera();
    const eye = [cam.eye[0], cam.eye[1], cam.eye[2] + travel]; // (the camera's place, in the field's own)
    const born = clock + late + GROW.soon * rnd(16), takes = GROW.pace[0] + (GROW.pace[1] - GROW.pace[0]) * rnd(17);
    // (Mostly of the kind the pointer is bringing up just now; some of the company whose ground it is; no
    // ferns, leaves or grass.)
    const company = COMPANIES[(clusterAt(cx, cz).plot || { company: 5 }).company];
    const local = company.kinds.filter(([name]) => KIND[name] < HEADED);
    const kind = rnd(19) < BROUGHT.own || !local.length ? strain.kind : oneOf(local, rnd(3));
    for (let attempt = 0; attempt < (spreading ? 8 : 4); attempt++) {
      const far = reach * (spreading ? Math.sqrt(hash(n, attempt, 1)) : Math.abs(hash(n, attempt, 1) - hash(n, attempt, 2))), round = hash(n, attempt, 3) * 2 * Math.PI;
      const x = cx + far * Math.cos(round), z = cz + far * Math.sin(round);
      // Rooted so that the point `aim` of the way up it is on the line from the eye to that spot.
      const rooted = (species) => {
        const f = make(species, x, z, rnd, { born, pace: takes });
        const up = clamp((GROW.aim * f.tall * Math.sqrt(Math.max(1 - f.leanX * f.leanX - f.leanZ * f.leanZ, 0))) / eye[1], 0, 0.85);
        f.x = x + (eye[0] - x) * up - GROW.aim * f.leanX * f.tall;
        f.z = z + (eye[2] - z) * up - GROW.aim * f.leanZ * f.tall;
        return f;
      };
      let flower = rooted(kind);
      // (The tall ones not on the camera's path.)
      if (SPECIES[kind].high && Math.abs(flower.x) < PATH) flower = rooted(KIND.oxeye);
      if (!room(flower, x, z)) continue;
      flower.meant = [x, z];
      flower.turn = 0; // (it rises with the pointer, not with the page's amplitude)
      flower.far = 0.02; // (and shows however far off)
      flower.stays = GROW.linger[0] + (GROW.linger[1] - GROW.linger[0]) * rnd(18);
      flower.away = 0;
      grown.push(flower);
      staleGrown = true;
      return true;
    }
    return false;
  }

  /* --- Drawing. */

  function render(cam, by) {
    const programs = sets[by].programs;
    const room = by === "mono" && ready("room") ? sets.room.programs : null;
    const aspect = size.w / size.h;
    const t = wide();
    viewProjection(cam, aspect, t, matrix);
    const box = footprint(cam);
    const needs = { i0: Math.floor(box.minX / PITCH), i1: Math.ceil(box.maxX / PITCH), j0: Math.floor((box.minZ + travel) / PITCH), j1: Math.ceil((box.maxZ + travel) / PITCH) };
    if (stale || !region || needs.i0 < region.i0 || needs.i1 > region.i1 || needs.j0 < region.j0 || needs.j1 > region.j1) replant(box);
    if (staleGrown) regrow();

    const typing = typed?.();
    const cell = (typing ? (typing.own || typing.cell)[0] : 7) * size.dpr; // a character's width on the picture
    gustData.fill(0);
    windData.fill(0);
    gusts.forEach((g, i) => {
      gustData.set([g.x, g.z, g.at, GUST.reach], i * 4);
      windData.set([g.wx, g.wz, GUST.sweep, GUST.lean], i * 4);
    });
    const amplitude = clamp(look.now.amplitude, 0, 1);
    const shown = still ? lit.goal : lit.now; // the palette as it is drawn: 0 grays, 1 colours
    const key = unit(MONO.from);
    // (A program keeps what it is given: one used twice in a frame, for those at rest and for those the pointer
    // brought up, is given it once.)
    const sent = new Set();
    const common = (u) => {
      if (sent.has(u)) return;
      sent.add(u);
      gl.uniformMatrix4fv(u.uViewProj, false, matrix);
      gl.uniform3fv(u.uEye, cam.eye);
      gl.uniform3fv(u.uForward, cam.f);
      gl.uniform3fv(u.uRight, cam.r);
      gl.uniform3fv(u.uUp, cam.u);
      gl.uniform2f(u.uTravel, 0, travel);
      gl.uniform1f(u.uTime, clock);
      gl.uniform1f(u.uAmplitude, amplitude);
      gl.uniform4f(u.uScreen, surface.width, surface.height, surface.height / (2 * t), cell);
      gl.uniform4f(u.uSight, SIGHT.near[0], SIGHT.near[1], thin, range);
      gl.uniform1f(u.uTyped, typing ? 1 : 0);
      gl.uniform1f(u.uLit, shown);
      if (shown < 1) {
        // (Mono's numbers: see MONO. In Color none of them is read.)
        gl.uniform4f(u.uPage, page[0], page[1], page[2], 0);
        gl.uniform4f(u.uKey, key[0], key[1], key[2], MONO.fill);
        gl.uniform4f(u.uForm, MONO.arch, MONO.through, MONO.throat, MONO.lap);
        gl.uniform2f(u.uLee, MONO.lee, MONO.round);
        gl.uniform4f(u.uTone, MONO.dense, MONO.under, MONO.foot, MONO.own[0]);
        gl.uniform4f(u.uSoft, MONO.soft[0], MONO.soft[1], MONO.soft[2], MONO.least);
        gl.uniform4f(u.uRoom, MONO.lane, MONO.ring, MONO.behind, MONO.own[1]);
        gl.uniform2f(u.uNear, MONO.near[0], MONO.near[1]);
        gl.uniform1f(u.uKeep, MONO.own[2]);
      }
      if (u.uGust) {
        gl.uniform1i(u.uGusts, gusts.length);
        gl.uniform4fv(u.uGust, gustData);
        gl.uniform4fv(u.uWind, windData);
        gl.uniform2f(u.uBreeze, still ? 0 : BREEZE.by, BREEZE.pace);
      }
    };

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, surface.width, surface.height);
    gl.disable(gl.BLEND);
    gl.clearColor(0, 0, 0, 0);
    gl.clearDepth(1);
    gl.depthMask(true);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    // The mist, behind everything. (It is a band along the horizon. Where the picture's highest rays, those of its
    // top row, are more than 0.2 rad below that, as from high above, its light is under 0.03 everywhere, too faint
    // for strike, which leaves out what is under 1/14: it is not drawn.)
    gl.disable(gl.DEPTH_TEST);
    gl.bindVertexArray(plain);
    let u;
    const unseen = Math.max(rayDirection(cam, -1, 1)[1], rayDirection(cam, 0, 1)[1], rayDirection(cam, 1, 1)[1]) < Math.sin(-0.2);
    if (!unseen) {
      u = programs.use("mist");
      common(u);
      gl.uniform2f(u.uLens, t * aspect, t);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LESS);

    // In Mono, the room near stems and near blooms are given, before anything that might show in it (see MONO).
    if (shown < 1 && room && (MONO.lane > 0 || MONO.ring > 0)) {
      for (const [set, count] of [[rest, counts.rest], [extra, counts.grown]]) {
        if (!count) continue;
        gl.bindVertexArray(set.heads);
        if (MONO.lane > 0) {
          u = room.use("lane");
          common(u);
          gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 2 * (SEGMENTS + 1), count);
        }
        if (MONO.ring > 0) {
          u = room.use("room");
          common(u);
          gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
        }
      }
    }

    // The ground's points.
    const columns = Math.ceil((box.maxX - box.minX) / SPECKS.apart) + 2;
    const rows = Math.max(1, Math.min(Math.ceil((box.maxZ - box.minZ) / SPECKS.apart) + 2, Math.floor(SPECKS.most / columns)));
    u = programs.use("ground");
    common(u);
    gl.uniform2i(u.uBase, Math.floor(box.minX / SPECKS.apart) - 1, Math.floor((box.minZ + travel) / SPECKS.apart) - 1);
    gl.uniform1i(u.uColumns, columns);
    gl.uniform1f(u.uApart, SPECKS.apart);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, columns * rows);

    // The flowers: their strands, then their blooms.
    for (const [set, count] of [[rest, counts.rest], [extra, counts.grown]]) {
      if (!count) continue;
      u = programs.use("strand");
      common(u);
      gl.bindVertexArray(set.strands);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 2 * (SEGMENTS + 1), count * STRANDS);
      u = programs.use("head");
      common(u);
      gl.bindVertexArray(set.heads);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
    }
    gl.bindVertexArray(null);
    gl.disable(gl.DEPTH_TEST);
  }

  function frame(elapsed) {
    // (Whatever is being built is asked after; until the set the field starts in is, there is no picture.)
    for (const which of ["color", "mono", "room"]) if (sets[which]?.state === "building") ready(which);
    if (!shownOnce && !drawnBy(lit.goal)) return null;
    const dt = clamp(elapsed, 0, 1 / 20);
    let moving = false;
    if (!still) {
      clock += dt;
      moving = look.step(dt);
      // While a gust crosses its patch the camera is kept steady: it drifts on slowly, and is steered no further.
      const blowing = gusts.some((g) => clock - g.at < GUST.steady);
      const slow = blowing ? GUST.slow : pointer.inside ? GROW.slow : 1;
      pace += (slow - pace) * (1 - Math.exp(-dt * (blowing ? 6 : 1.6)));
      travel += DRIFT.speed * pace * dt;
      for (let k = gusts.length - 1; k >= 0; k--) if (clock - gusts[k].at > GUST.life) gusts.splice(k, 1);
      // (The flowers of a signature gone are let go of once the last of them is in the soil.)
      if (leaving.length && leaving.every((going) => clock > going.dies + GROW.wither + 0.1)) {
        leaving = [];
        stale = true;
      }
      if (lit.now !== lit.goal) {
        // (A change away from Color waits for Mono's programs, which draw it, to be built.)
        if (lit.now < 1 || lit.goal >= 1 || drawnBy(0)) lit.now = lit.goal > lit.now ? Math.min(lit.goal, lit.now + lit.pace * dt) : Math.max(lit.goal, lit.now - lit.pace * dt);
        moving = true;
      }

      // The pointer turns the camera, on Topography's spring (see STEER).
      if (!blowing) {
        const across = pointer.inside ? clamp((pointer.x / size.w) * 2 - 1, -1, 1) : 0;
        // (How far it may turn goes by how far to either side this band sees.)
        const sees = (Math.atan(wide() * (size.w / size.h)) * 180) / Math.PI;
        const most = STEER.turn[0] + ((STEER.turn[1] - STEER.turn[0]) * (sees - STEER.view[0])) / (STEER.view[1] - STEER.view[0]);
        steer.to = ((clamp(most, 0.6 * STEER.turn[0], 1.2 * STEER.turn[1]) * Math.PI) / 180) * across;
      }
      steer.velocity += (STEER.spring * (steer.to - steer.yaw) - STEER.damp * steer.velocity) * dt;
      steer.yaw += steer.velocity * dt;
      // And flowers come up where it is on the ground as the camera sees it now, without waiting for the camera.
      if (pointer.inside) {
        const here = groundAt(camera(), (pointer.x / size.w) * 2 - 1, 1 - (pointer.y / size.h) * 2);
        spot = { x: here.x, z: here.z + travel };
      }
      tend(dt);
    }

    // (The picture stands as it is while what its palette needs is being built, and is drawn again once it is.)
    const building = ["color", "mono", "room"].some((which) => sets[which]?.state === "building");
    const by = drawnBy(still ? lit.goal : lit.now);
    if (!by) return "moving";
    if (still && !dirty) return building ? "idle" : "rest";
    dirty = false;
    render(camera(), by);
    stage.drawn(clamp(look.now.opacity, 0, 1));
    shownOnce = true;
    // The other set, in an idle moment, where building it holds nothing up (see sets).
    if (!spare && !building) {
      spare = true;
      if (gl.getExtension("KHR_parallel_shader_compile")) (window.requestIdleCallback || ((task) => setTimeout(task, 1500)))(() => { build("color"); build("mono"); stage.wake(); });
    }
    if (still) return building ? "idle" : "rest";
    const settling = Math.abs(steer.yaw - steer.to) > 1e-5 || Math.abs(steer.velocity) > 1e-5;
    const busy = moving || settling || gusts.length > 0 || grown.length > 0 || leaving.length > 0;
    return busy ? "moving" : "idle";
  }

  const redraw = () => {
    dirty = true;
    stage.wake();
  };

  function release() {
    released = true;
    for (const which of ["color", "mono", "room"]) if (sets[which] && sets[which].state !== "failed") sets[which].programs.dispose();
    for (const set of [rest, extra]) {
      if (!set) continue;
      gl.deleteBuffer(set.buffer);
      gl.deleteVertexArray(set.strands);
      gl.deleteVertexArray(set.heads);
    }
    if (plain) gl.deleteVertexArray(plain);
  }

  try {
    init();
    stage.start();
  } catch (error) {
    stage.destroy(release);
    throw error;
  }

  return {
    canvas: surface,
    ready: stage.ready,
    resize: stage.resize,
    pause: stage.pause,
    resume: stage.resume,
    parts: PARTS,

    set({ shot, amplitude, opacity, seed } = {}, { along, settle = false } = {}) {
      if (shot) framed = shot;
      look.to({ ...(shot ? framing(shot) : {}), amplitude, opacity }, { along, settle: settle || still });
      if (seed) resign(seed, settle || still);
      redraw();
    },

    /** The page's theme. The colours are the picture's own on either
        page; Mono's grays are struck for the paper they stand on (see
        MONO, PAGE). */
    setTheme(name) {
      page = PAGE[name] || PAGE.dark;
      redraw();
    },

    /** The page's palette: in Mono the picture is drawn in its grays, in
        Color in its colours. A change goes as the light would come (see
        LIGHT), over `ms` (at once without, or with reduced motion); one
        overtaken midway turns back from where it is. */
    setPalette(name, ms = 0) {
      lit.goal = name === "mono" ? 0 : 1;
      if (sets.color || sets.mono) build(lit.goal < 1 ? "mono" : "color");
      if (ms > 0 && !still) lit.pace = 1000 / ms;
      else lit.now = lit.goal;
      redraw();
    },

    /** The pointer on the band: it steers the camera, and flowers come
        up where it is on the ground. Gone, the camera comes back to the
        middle and they go back into the soil. */
    setPointer(x, y, active) {
      if (active) {
        pointer.x = x;
        pointer.y = y;
      }
      if (active !== pointer.inside) stage.wake();
      pointer.inside = active;
    },

    /** A press sends a band of wind through the flowers about its spot
        on the ground, the way that is down the screen. (One more than
        can blow at once lets the oldest go.) */
    ripple(x, y) {
      if (still) return;
      const cam = camera();
      const here = under(cam, x, y, GUST.about);
      // (Down the screen is back along the camera's heading.)
      const heading = unit([-cam.r[2], 0, cam.r[0]]);
      if (gusts.length >= GUST.count) gusts.shift();
      gusts.push({ x: here.x, z: here.z, at: clock, wx: -heading[0], wz: -heading[2] });
      stage.wake();
    },

    /** What the readout shows as the height under the pointer: how high
        the bloom nearest its spot on the ground stands just now, in
        tenths of a metre (it rises as the flower grows, and dips in a
        gust); nothing where no flower is near. */
    sample(x, y) {
      const cam = camera();
      let best = null, nearest = 0.3;
      // (A flower is under the pointer where the part of it GROW.aim names is: its root, or its bloom.)
      const consider = (f) => {
        if (!f || f.species >= HEADED) return;
        const at = under(cam, x, y, f.tall * Math.sqrt(Math.max(1 - f.leanX * f.leanX - f.leanZ * f.leanZ, 0)));
        const away = Math.hypot(f.x + GROW.aim * f.leanX * f.tall - at.x, f.z + GROW.aim * f.leanZ * f.tall - at.z);
        if (away < nearest) { nearest = away; best = f; }
      };
      for (const f of grown) consider(f);
      if (region) {
        // (Those rooted along the ground from under the pointer toward the camera, as far as the tallest could stand.)
        const far = under(cam, x, y, 0), near = under(cam, x, y, 0.9);
        const steps = Math.ceil(Math.hypot(near.x - far.x, near.z - far.z) / PITCH);
        for (let k = 0; k <= steps; k++) {
          const i = Math.floor((far.x + ((near.x - far.x) * k) / Math.max(steps, 1)) / PITCH), j = Math.floor((far.z + ((near.z - far.z) * k) / Math.max(steps, 1)) / PITCH);
          for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) for (const f of planted.get(keyOf(i + di, j + dj)) || []) consider(f);
        }
      }
      if (!best) return { height: 0 };
      const [lx, lz] = gustAt(best);
      const lean = Math.min(Math.hypot(best.leanX + lx, best.leanZ + lz), 0.93);
      return { height: best.tall * ease(grownOf(best) / 0.72) * Math.sqrt(1 - lean * lean) * 10 };
    },

    destroy() {
      stage.destroy(release);
    },
  };
}
