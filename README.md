# Sheron Yang Portfolio Website

This is the sourcecode for my personal website.

## Structure

| File | Role |
|---|---|
| `index.html` | Markup: masthead, axes, the field's band, the two lists (projects, posts), contact panel, one `<article>` per project, footer |
| `css/main.css` | All styling: tokens (palette, type scale, layout anchors like `--line`), the frame, index, panels, motion, responsive and reduced-motion rules |
| `js/main.js` | Entry point: hash routing between views, the two lists, panel and sheet transitions, the intro, field framing per view, probe readout, the palette switch, and the change of theme (out of reach for now, see below) |
| `js/field.js` | The particle field: GLSL shaders + a small WebGL renderer (no libraries) |
| `js/background.js` | Mode and palette preferences, lazy loading, first-frame crossfades, visibility and teardown |
| `js/ascii.js` | The typed screen: sets whichever background is showing in Lekton characters, and mixes two of them cell by cell while they change; and types a picture in parts (the flower field's) in smaller characters, each part from characters of its own and in its own color |
| `js/frame.js` | The frame typed to match: the rulers on the axes and their carets on the band's grid, the panels' typed edge, the name lettered in the band's characters, and the frame's moves as stairs a character at a time; and the band's own height, a whole count of rows that reaches from ruler to ruler |
| `js/wave.js` | The waves typed over the page, drawn by the GPU: a panel's place filling with the band's characters cell by cell, the wave that takes a panel as it passes, and a change of theme turning the whole page over from the switch |
| `js/clearing.js` | Where the band's characters make way for the words set over it (the caption, the readout, the row pointed at): every cell's distance from the letters' own ink, and which words the band gathers at where the pointer is on them (a list's row) |
| `js/stage.js` | WebGL 2 lifecycle and framing helpers for the flower field (preloaded with the page) and the hidden Slats and Topography |
| `js/slats.js`, `js/topography.js` | Plain-JS ports of React Bits Micro Slats and Topography |
| `js/flowers.js` | The Flower Field background: a meadow of flowers modelled one by one (stem, leaves and a bloom of one of thirteen kinds), planted in clusters, the camera that drifts over it and turns a little with the pointer, the flowers that come up under the pointer (more the longer it stays), the band of wind a press sends through them, the change between Mono and Color, and Mono's own grays and light; drawn out of sight as a picture in parts for the screen to type |
| `js/cursor.js` | The elastic cursor: a ring typed in characters on the page's grid |
| `js/text.js` | The typewriter: text types itself in, a key at a time, on one clock locked to the display's frames |
| `js/blog.js` | The blog: a sheet for each post, a post's text fetched and set when it is first wanted, the list of its sections, and `<post-demo>`, the frame a post's live demos run in |
| `js/markdown.js` | A small Markdown reader for the posts, fetched with the first post opened |
| `blog/` | The posts themselves, apart from the page's code: `posts.js` (the list) and a folder for each post (see [Blog](#blog)) |
| `.nojekyll` | Has GitHub Pages serve the files as they are (it would otherwise turn every `post.md` into a page of its own) |
| `fonts/` | Self-hosted subset fonts, their licenses, and `build.py`, which produced them |

## Views

The page is one screen with six views, each linkable:

| URL | View |
|---|---|
| `/` | Home: the field as a landscape |
| `/#/projects` | The project index (the field becomes a texture) |
| `/#/projects/<slug>` | A project's panel, e.g. `/#/projects/ann` |
| `/#/blogs` | The blog's list of posts, the project index's twin |
| `/#/blogs/<slug>` | A post, on a sheet over the whole page, e.g. `/#/blogs/no-limit-pokerbot-recap` |
| `/#/contact` | Contact (the field calms) |

Back/forward and Escape move between them; ← / → page through projects. On
touch screens, hold a finger on the field to probe it.

The bottom-left corner names the background, **0x466C6F7765727300** (the
flower field, by the bytes of "Flowers" and a closing NUL in ASCII),
marked as chosen: it is the only one offered. **Waves** (the particle
field), **Slats** and **Topography** are kept in the code but not offered
(`hidden` in `js/background.js`); Waves stands in where the flower field
can't run (no WebGL 2, or it fails to load), and the switch then goes. The
choice is saved in `localStorage` (key `background`); blocked storage, an
unknown value or one no longer offered opens the flower field, and what was
saved is left as it was. The bottom-right corner offers the two palettes,
**Mono** and **Color**, marked the same way and saved apart from the
background (key `palette`; Color for a new visitor): the page in one ink,
or with the flower field's colors, which a post's charts take too. Waves
has none, so where it stands in, Mono / Color changes only the charts.
The code of any other background offered is fetched in an idle moment
after the intro (none is now: the flower field's comes with the page; and
not with Save-Data on), and each is built the first time it is chosen, or
when the pointer rests on its name. A change takes
1.5 s (950 ms where the canvases are shown instead, see below), and a new
choice can overtake it midway. The background leaving is
paused and kept for 30 s, so it can come straight back, then released.
Reduced motion uses static backgrounds and immediate switches. Hidden tabs
stop rendering. A graphics context the browser takes back (a driver
reset, a long sleep) is made again when it returns: the band types on,
and the panels' waves are rebuilt when next wanted (until then a change
of view happens at once).

Every background is typed. Each draws a small picture out of sight (half a
pixel per CSS px), and one screen, `js/ascii.js`, sets it in Lekton
characters on a single grid: in each cell, the character from
`.-:+*<xo#0%@` whose ink matches the light there. A change runs in the
characters alone: both pictures go on as they are, and the cells turn over
from one to the other in soft drifts that cross the band at an even pace
(from the right when moving along the switch, from the left when moving
back), each easing through the characters between. Each cell's light also
follows its picture with a short lag, so characters change gradually
instead of flickering at a step. A project's signature (a row hovered in
the list, or a project opened) is typed over the old one the same way,
where the waves used to scroll a long way to reach it. On its own (home)
the band stands out with extra contrast; under the project list or a
project it recedes, the same characters struck fainter. Waves
draws its points as soft splats, so their lattice doesn't beat against the
small picture's pixels; Slats is set on the grid itself, a slat to every
character, its sea seen from farther off (zoomed out threefold, so its
swells come smaller and closer together); Topography draws fewer, wider contour
lines, so that each runs as a trail of characters. If the screen can't run
(no WebGL, or it fails), the backgrounds' canvases are shown and
cross-fade instead; `TYPED` in `js/background.js` turns the typing off.

The band is whole rows of its grid: as many as cover the space between
the two lines (`--line` from the top and the bottom of the window), an odd
count, so that one row runs through the middle. Its first row therefore
starts a little above the top line and its last ends a little below the
bottom one (a row at the most), and the rulers are typed on the rows next
to those: the band's characters stand directly against both rulers, a row
apart like any two rows inside it, at every size of window and every
pixel ratio (`rowsBetween` in `js/frame.js`, `--ov-top` and `--ov-bottom`
in `css/main.css`). The band's box used to stop at the two lines and cut
its first and last rows short; in a window where most of a row was cut
off, a strip of blank paper deeper than a row lay between each ruler and
the band. Its canvas is exactly those rows in the screen's own pixels, so
nothing is cut and nothing is stretched.

A typed picture has no edge. Where its light sinks below the lightest
character's, its points go on, in fewer and fewer of the cells and struck
fainter, until none is left. Each cell has its turn, in an order spread
evenly over the screen (a blue-noise mask, made as the page starts), so
the picture thins out like a mist instead of ending on a line. It runs
from ruler to ruler and settles against them: toward either, what is
brighter than a point is struck lighter, so nothing heavy stands against
the rulers, while the points run on. (The screen does this. The
backgrounds dim themselves toward the axes only where their own canvases
are shown: dimmed whole and then typed, a picture's quiet end fell below
the lightest character and was cut off in a straight line, leaving an
empty strip under the name and around the caption.) On the lighter grid
of points that small or slow screens get, each point carries the light of
the four it stands for, so a phone's landscape is as bright as a wide
screen's; and on a tall band Topography's camera looks further down, so
the land fills it instead of fading into an empty sky.

Flower Field is a meadow at night, and a camera that drifts over it. It
is drawn after a photograph (wild flowers in a dark hollow, a teal glow
at its far end), which is not part of the site: its blooms were the
models for the field's flowers, one kind at a time, and the field's
colors are read from it. Nothing of it is fetched; the field is drawn
from numbers (`js/flowers.js`). It is typed, as the others are, but as a
picture in parts (`PARTS`, `OWN` in `js/ascii.js`):

- **A picture in parts.** The other backgrounds hand the screen ink on
  nothing: so much light to a cell, struck in the page's one ink from one
  row of characters. The field hands it a picture in which every spot
  says what is there: the color it is struck in, and which of the field's
  own sets of characters it is struck from, four to a set, lightest first
  (`SETS`). A stem is struck from `.:!|`, or from `.,//` or ``.`\\`` when
  it leans; a leaf from `(` and `{`, `)` and `}`, `v` and `Y`; a daisy's
  ray from strokes that run the way the ray points on the screen; a
  cosmos's broad petal from `.oO0`, with strokes where two petals meet; a
  star's points from `^`, `v`, `<` and `>`; an anemone's petals from
  `.wWM`; an aster's rays from `.+x*`; a clock from `.:+*`; a plume from
  `.'~"`; a button from `.o0@`; a marigold's dome from `.o8&`; an
  umbel's florets from `.:%#`; a bloom's heart from `.*o@` or `.:%#`.
  Which of a set's
  four a cell gets is the part's light there, so a bloom far off, or half
  hidden, is a point or a small mark, and a close one a heavy figure.
  Where two parts share a cell, the one later in the list has it: a
  heart is not lost among its petals, nor a petal behind a stem.
- **Characters of its own.** The field is typed on a finer grid laid over
  the page's: 6 px type, 2.25 times as many characters as the page's 9 px
  has, a character to a cell. On a band 500 px high the nearest ox-eye
  daisies are some nine characters across, the nearest cosmos thirteen. The
  page's own grid does not change: the rulers, the name, the cursor and
  the clearings stay on it.
  (Of three sizes tried side by side, 9, 7.5 and 6 px, the finest was
  chosen by eye; `OWN.size`.)
- **Its own colors.** With **Color** each character is struck in the color
  of its part: petals, hearts, leaves and stems in the photograph's hues,
  each set as light as a thin stroke has to be on the dark page to read
  as that color, and a little more vivid (`TINT`).
- **Mono has grays and a light of its own** (`MONO` in `js/flowers.js`).
  The colors' own grays did not do. In them a cosmos's heart was 32 of
  255 from its petals, an aster's 24 and a marigold's 20; a bloom's two
  sides were the same gray, so nothing said how it was turned; a bloom
  behind a stem took the stem's cells; and what stood far off was nearly
  as strong as what stood near. In Mono, now:
  - *Every part has a gray of its own.* A part's gray is its color's as an
    old film would take it, less of its red and more of its blue (`film`),
    so the yellow and orange kinds are darker than the white ones. A
    bloom's heart is then set off from its petals: no lighter than half
    their gray under light petals, a third of the scale lighter in darker
    ones (`GRAY`). On the dark page a near cosmos's heart is 60 of 255
    from its petals, a marigold's 66, an ox-eye's 93. Stems are quieter
    than any bloom's lit side (a third of a white petal's contrast with
    the paper), leaves quieter again.
  - *One light, from the left.* It comes from above, to the left and a
    little behind the camera, and it stays there as the camera turns:
    nothing in it goes by where the eye is, so a bloom keeps its grays as
    the view turns, and what moves is only where it stands. A petal is
    taken to arch, so the petals on the side of the light are lit and
    those across the bloom are in shade, darker toward their tips; the
    far side of a bloom is in the bloom's own shade besides; a seed ball
    or a dome darkens across its width; a hair, which has no face to
    turn, is lit half round. Petals are darker down in the throat and
    where one lies under the next; a stem is darker under its own bloom
    and down among the others. A near bloom's lit side then has 1.3 to
    2.3 times the contrast with the paper that its far side has, by kind
    (a button's dome 2.6).
  - *The character follows the light, the gray the part.* A set's
    heaviest character is kept for a part in full light, its lighter ones
    for a part in shade, its point for the dark of a throat (over the
    petals of near blooms: the heaviest 58%, the next two 16% and 25%,
    the point hardly ever); and each is struck in the part's own gray
    under that light. So a heart is a heavy character in a dark gray
    among light ones, and a petal's turn from the light shows twice, in
    its characters and in their gray.
  - *Far off, softer.* Everything draws toward the paper's gray with
    distance, from 4 m off to 9.5 m, by six tenths at the most, and a
    bloom's two sides draw together with it: blooms past 8 m have half
    the contrast with the paper that near ones have. The near flowers
    keep the whole range.
  - *Room for what is near.* Where two parts meet in one character's cell
    the screen gives it to the one later in the field's list, whichever is
    nearer: a bloom behind a near stem took the stem's cells, so a stem
    was broken wherever it crossed a clump. In Mono a near stem is given
    a lane, one character to either side, and a near bloom a ring one
    character wide about its own outline, in which nothing further off
    shows (both are drawn into the depth buffer first, a little behind
    the stem or the bloom, by two programs of their own, which Mono's
    picture does not wait for). A tall stem in front of a clump then has
    its stroke in 19 of the 20 rows of characters it crosses, where it
    had it in 5 of 6; no stem behind a near bloom comes up to its
    outline; and a bloom in front of blooms whose characters come later
    keeps nine in ten of the cells it reaches into, where it kept half.
    The lanes and rings narrow to nothing between 5.5 and 8.5 m off.
  - *What the pointer brings up has a light of its own.* Its blooms are
    lit evenly, with no side in shade, and a little lighter than their
    kind; their room is wider; and they do not soften with distance. So
    the trail shows against the meadow it crosses, for as long as it
    stands.
  - *On either paper.* The grays are struck for the paper they stand on
    (`PAGE`), and nothing is struck in a gray within a tenth of the
    paper's. On the gray paper of the light page a white petal in shade
    would be the paper's own gray, or darker: there, petals and seeds are
    struck lighter than the paper whatever shade they are in, hearts
    darker, and stems, leaves and soil darker but quieter.

  **Color** is as it was: none of Mono's numbers is read when the palette
  is Color, and its picture is the same texel for texel.
- **Every flower by itself.** Thirteen kinds bloom, each after blooms of
  the photograph, and three more cover the ground (`SPECIES`). Each is
  told from the others by more than its color: what its bloom is put
  together from, how large it is and which way it faces, what its middle
  is, how high it stands and where its leaves are. They were looked at
  side by side in **Mono** first, as it then was, where only the
  characters told.

  | Kind | After the photograph's | What marks it, in characters |
  |---|---|---|
  | Cosmos | large white blooms, left and right (one in four of the field's is blush) | The largest: eight broad petals in a shallow bowl, typed `0` with strokes where they meet, about a small tuft `#`. It nods on a tall bare stem that arcs, and is as often seen from the side as from in front; two long thread leaves |
  | Ox-eye | daisies with large orange discs, at the right | A ring of full strokes, thirteen straps lying flat, about a disc of `@` a third of its width, orange in Color. It faces the light; a straight stem with leaves all the way up |
  | Spray | sprays of small daisies in the middle | Heads of two or three characters, `+` and `x` about a yellow eye, three to five to a plant on thin stems that spread from one root |
  | Clock | dandelion heads gone to seed | A round ball of seeds `.:+*`, seen through to its far side, on a straight leafless stem over a rosette of leaves flat on the ground |
  | Plume | feathery heads low in the middle | A soft cloud, wider than it is high and wider than a clock, of marks `' ~ "`, seen through |
  | Spider | orange flowers of thin rays | Eleven hairs of unequal length with gaps between them, bent back past flat, and hardly a middle; rust fronds at its foot |
  | Aster | small flower striped rose among them, and the orange one above it | Sixteen thin rays typed `*` about a pale eye; rose (the photograph's pinkest, which a thin stroke shows as coral), one in three orange |
  | Star | pointed white flower | Nine points, `^ v < >` and slanting strokes, about a yellow-green eye; low |
  | Anemone | pale flowers at the very bottom | Seven broad pointed petals typed `w W M` about a yellow-green eye; sage white, three in ten cream; low, over broad leaves |
  | Marigold | yellow pompons near the ground | A dome of `8 &` with a short fringe of `o`; two in five deeper orange |
  | Button | smallest yellow heads | A dome `o 0 @` of a few characters |
  | Umbel | rose head at the top left | A flat plate of florets `% #` with gaps between them, on a tall stem; one in three cream |
  | Mound | low white clusters in the moss | A cushion of florets `' + *` on the ground |
  | Grass, fern, leaves | ground cover | Blades, fronds (some orange) and broad leaves, no bloom |

  Most pairs of kinds have none of their characters in common (read
  back from the picture the field hands the screen, bloom by bloom).
  The three nearest pairs are a spray and an aster (the same
  marks, a spray's heads a third the size and several to a plant), an
  ox-eye and a spider (both strokes: one a full ring about a large disc,
  the other a few hairs about nothing), and a star and an ox-eye (half
  of a star is its points). Seven kinds come in a second color as well
  (`TINT.other`), so that no two plants of a cluster need be alike. The colors are the photograph's
  own, which has no blue and no strong pink: creams, a sage white, amber
  and orange, a rose that a thin stroke shows as coral, yellow-green.

  Each flower has its own place, the way its bloom faces, its height and
  its bloom's size, the lean of its stem, and how far it has grown (one
  in ten is a bud, one in ten half open). Which flower stands where is
  worked out from the place's own number, so the field is the same field
  on every visit.
- **Planted in clusters.** As in the photograph, the flowers stand in
  clusters, each of a company of kinds (`COMPANIES`): tall whites (cosmos
  and ox-eyes), clocks with plumes, embers (orange spiders and
  marigolds), pinks (asters and umbels), plumes with stars and anemones,
  sprays of small daisies, golds, a carpet of low mounds and anemones,
  ferns. A cluster is a ragged ellipse a metre or two across, fullest at
  its middle; four plots in five of a 1.7 m lattice hold one, and between
  them the ground is open but for grass, a fern, broad leaves, a lone
  button. The tall companies keep to the sides of the camera's path, so
  they pass close by on either hand and stand in front of what is further
  off; the low ones grow on the path too, so that a narrow band, which
  sees little to either side of it, has flowers near as well. (Looser
  and tighter plantings were tried beside this one. In all it holds about
  as many blooms as the sparse, even planting chosen earlier.)

  A bloom is drawn as a square that faces the eye, in which every spot
  finds what the eye's ray through it meets (`HEAD`): petals cut out of a
  cone about the bloom's axis (a daisy's nearly flat, a cosmos's a
  shallow bowl, a spidery one bent back past flat, a bud's a narrow
  funnel that opens out), seen from inside or from behind; the heart, a
  small ball (a marigold's a large one); a clock, a ball of seeds, and a
  plume the same pressed flat; a button, a dome; an umbel and a mound,
  domes pressed flat, of florets with gaps between them. So a bloom is
  seen as it would be from wherever the camera is, at any size, and turns
  as the camera passes it. Stems and leaves are ribbons along a curve.
- **Near and far.** Every flower within 6.5 m of the camera shows. Beyond
  that fewer and fewer do, each coming into sight at its own distance, and
  a bloom smaller than a character is one mark in its color, so the far
  field stays a scatter of marks. What is far takes the color of the
  mist: a band of teal points along the horizon, brightest where the
  camera is headed, after the glow in the photograph's hollow. Now and
  then a speck of light drifts in the air. Nothing nearer than 0.4 m is
  drawn.
- **The camera.** It stands 2.7 m up and looks 27 degrees down, well
  above the flowers and back from them, through a lens a little wider
  than Topography's: the band holds several drifts of flowers from side
  to side, and its nearest blooms still show their petals. (Four views
  were tried side by side: the first one, 1.35 m up and 20 degrees down,
  as someone standing in the meadow would see it; one pulled back to
  2 m; this one; and a low, wide one with the horizon in the band.) It
  drifts forward at 0.2 m/s, as Topography's does. Near stems pass
  quickly and far blooms slowly, because they are where they are. On a
  band with little room (less than 440 px high, or as narrow as a
  phone's) it does not pull back as far, down to the first view at
  280 px, so that the nearest blooms keep their petals (`ROOM`,
  `CLOSE`). The page's framings are views of the same field: the
  intro's line is the ground seen from its own level, with nothing
  grown yet; behind the lists the field is seen from straight above,
  its blooms face on; behind the contact panel from higher up, part
  risen. On a tall band (a phone's) it looks further down.
- **The pointer turns it a little.** About a spot in the middle of the
  meadow, 9 m ahead, as Topography's camera turns about the middle of its
  land: toward the pointer's side, one degree with the pointer at a wide
  band's edge and half a degree on a phone held upright (the owner's
  numbers; it was six degrees and a step aside before). The camera
  stands as far to the other side as that takes, 16 cm at the most. So
  the far field hardly moves, and what is near shifts against it: the
  nearest blooms by some forty px from one edge to the other on a wide
  band, a near bloom across the cluster behind it. It neither looks up
  nor down for the pointer, and never rolls: the horizon stays where it
  is. It follows the pointer on Topography's own spring (`STEER`): it
  sets off from rest, is nine tenths of the way in half a second, is
  carried through a reversal, and comes back to the middle the same way
  when the pointer leaves. It sets out from a place along its path where
  the ground is well planted for a good while (`DRIFT.from`).
- **Flowers come up under the pointer, more the longer it stays.** At
  once, whatever the camera is still doing: they are placed by the
  camera as it is in that frame. Each bloom opens where the pointer is
  on the screen: the flower is rooted as much nearer the camera as its
  height takes, and its stem comes up to the pointer from below
  (`GROW.aim`). How many come up goes by how long the pointer has been
  about the place (`GROW`):
  - A quick pass leaves a light trail: three flowers to a metre of the
    pointer's way over the ground, however fast it goes, from one
    frame's spot to the next, so that a fast sweep leaves no gaps.
  - A slow pass leaves a fuller one: beside those, up to twelve a second
    come up where the pointer is, once it has been about the place for a
    third of a second, fewer before.
  - Where it stays, a patch fills out in waves, 0.4 s apart: two flowers
    the moment it arrives, then each wave further out than the one
    before, from 0.2 m to 0.8 m about the place in two and a half
    seconds, into the gaps. No bloom is brought up nearer another than
    their sizes allow, nor on top of a flower that stood there, so each
    can still be told; when there is no room left the patch is full, a
    dozen blooms after two seconds and some forty in the end. (Lighter
    and fuller patches were tried beside this one.)

  The field keeps the time itself, so a patch goes on filling while the
  pointer sends nothing, and a hand's small movements count as staying.
  What comes up is of every kind, in runs (`BROUGHT`): a metre or two of
  a trail is of one kind and the next stretch of another; a patch two
  seconds old is of three or four, and of more as it fills; and some of
  the kinds that grow where it is are always among them. So a curve
  drawn across the meadow reads as a line of blooms, and shows the
  meadow's variety as it goes. Each takes 0.45 to 0.8 s: a
  stem out of the soil, in the light green of new growth, then a bud
  that opens. It stays rooted where it came up. A trail stays about a
  second and a half after the pointer has left it (the owner's number),
  and while the pointer rests anywhere on the band it waits: a curve
  stands while its end fills out, and goes a second and a half after
  the pointer has moved on. Then it goes back into the soil in about a
  second, from its oldest end. While the pointer is on the band the
  camera drifts at a third of its pace, so that a trail stays where it
  was drawn. A finger held on the band does the same.
- **A press sends a band of wind.** Through the patch about the press:
  the flowers seen under the pointer and those within 1.7 m of them,
  less toward the patch's edge. The band goes down the screen. It
  reaches the patch's far side (its top, as seen) at once and its near
  side 0.7 s later (0.7, 1.2 and 1.8 s were tried), and each flower has
  its own turn. When the band reaches it its stem goes over in 0.13 s,
  from its root, which stays where it is, bending more and more toward
  its tip, as far as 57 degrees (a tall stem a little further than a
  short one, and more slowly back; no two quite the same way). Its
  bloom follows 0.08 s behind and nods a little further. A tenth of a
  second later it is let go, and springs back (swinging through upright
  once or twice) to exactly where it stood. So the upper flowers are
  lifting back up while the lower ones are still going over: the top
  third of a patch is three quarters back 0.56 s after the press, when
  the bottom third is only reaching its furthest. How far a flower
  leans is worked out from the time since each press alone, so nothing
  of a gust is kept, and gusts add up: a second press while flowers are
  still coming back bends them on from where they are, with no reset.
  Meanwhile the camera is held steady for 0.9 s: it turns no further,
  and drifts on at a third of its pace.
- **A change of palette goes as the light would come.** The palette is
  the field's own to draw. To **Color** the color comes from the glow at
  the far end of the field toward the camera, things 12 m off first and
  those at the camera's feet last, a bloom a little ahead of the green
  about it; to **Mono** it goes back the same way. It takes 0.9 s, and a
  change overtaken midway turns back from where it is (`LIGHT`).
- **A project's signature** plants the field anew, with its own mix of
  the kinds: the flowers that stand go back into the soil and others come
  up, each in its turn, in about a second.
- **Loading.** The field is code alone, and its code comes with the page
  (`index.html` preloads `js/flowers.js` and `js/stage.js`). What types
  it (four shader programs of its own, four of the screen's, a strip of
  its characters) is built as it is first shown. Waves, where it stands
  in for the field, is typed by the very programs it was typed by before
  the field came. Its own programs come as sets (`sets` in
  `js/flowers.js`). Color's four hold nothing of Mono: they are what they
  were before Mono had a light of its own, and are built as fast. Mono's
  four also draw the change between the palettes. Only the set of the
  palette the visitor is in is built before the field shows; the other
  is built in an idle moment after, so that a change of palette finds it
  ready (pressed sooner, the change starts once it is). The two programs
  that give near things their room in Mono are built behind Mono's, and
  its picture is drawn without room until they are there. Chosen cold,
  with no pointer resting on its name first, the field is ready about
  two fifths of a second after the press in Color, as it was, and about
  a third longer in Mono, whose bloom program is larger (Topography in
  a sixth, Slats in a tenth), and its change starts then.
  If it cannot be loaded or built, it leaves
  the choices for that visit, which is announced, and the page stays with
  (or falls back to) a background that works.

The grid and the page's words stay where they are throughout, and with
reduced motion nothing moves: the field is one still picture, the pointer
brings nothing up, a press sends no gust, and a change of palette or of
background happens at once. The readout's `Z` under the pointer is how
high the bloom under it stands, in tenths of a metre: it rises as a
flower grows, and dips in a gust.

The light page is out of reach for now. Where **Dark** and **Light**
stood are the two palettes, and the page is always the dark one. The
light page is kept for its return, not removed: its palette
(`[data-theme="light"]` in `css/main.css`), how its characters are struck
(`STRIKE.light` in `js/ascii.js`) and the typed change of theme
(`setTheme` in `js/main.js`). What follows about it describes it as it is
kept. (The flower field's colors were chosen for the dark page, and
Color has not been looked at on the light one. Its Mono is struck for
either paper, and was checked on both: see Mono above.)

The page has two themes, grays only, a paper and three inks each
(`css/main.css`). The dark one is the reference, and the light one is
made from it. As the dark page's negative (`#ededed`), the light page gave
off 85% of the light a white screen does, over nearly all of its area,
where the dark page gives off 2%: hard on the eyes. So its paper is a
middle gray (`#a0a0a0`, 35% of white), its ink is the dark page's paper
(`#121212`), and the band lies on a ground of its own, a shade under the
paper (`--band`: `#9b9b9b`, the dark page's second ink), so that the
field reads as set into the page and less of the page is its lightest
tone. The paper goes no deeper: at that gray, dark type and light type
are about equally strong, and under it the page would want light ink.
The two quieter inks keep the contrast they had on the lighter paper
(5:1 and 2.2:1) against the band, the deepest ground they stand on. On a
gray this deep that sets them close to the first ink, so a post's charts,
whose marks are told apart by tone alone, take the ink there at the
strengths the dark page's second and third inks have over its paper
(64% and 35%: `blog/no-limit-pokerbot-recap/charts.css`).

The two themes strike the characters differently, so that they read
alike. Light type on dark paper reads heavier than it is, and dark type
on light paper lighter: the thin, soft-edged characters that glow on the
dark page came out pale and blurred on the light one. On the light page
their edges are firmed (a stroke's soft rim is drawn up to full ink, so
even a stroke thinner than a pixel is struck whole), the faint ones are
struck harder, and all are set in the regular cut at every pixel ratio
(`STRIKE` in `js/ascii.js`; the dark page sets them bold where a pixel is
a whole CSS px, to keep thin strokes, and firmed they keep by themselves).
The frame's typed parts (the name, the rulers, the panels' edge) are
firmed the same way in CSS: struck four times in one place
(`--typed-firm` in `css/main.css`).

Where the page's words lie over the band (the caption, the readout, the
project row under the pointer), the band's characters make way for them
(`js/clearing.js`). The words are
drawn as they stand, letter by letter, and every cell of the grid is
given its distance from the nearest of their ink. The cells the ink
touches make way entirely, and those about them less and less, out to a
few characters away: the picture parts around the letters themselves,
along their ascenders and round their ends, and thins toward them, and a
ridge or the pointer's lift passing by flows around the words. A clearing
opens as its words are typed, a moment ahead of the keys, and closes
behind them when they are struck out; the cells get there by degrees,
giving way quickly and coming back slowly. Under the project list the
band stays an even texture, and only the row pointed at stands clear of
the signature it previews.

On that row the band goes on answering the pointer. A row's words are two
close lines of large type: making way for them left no cell free where
the pointer was, so the surface it lifts went blank under it, and the
band seemed to stop the moment the pointer came onto a title. Now, within
about 110 px of the pointer, the picture gathers against the row's words
instead of giving way to them: only the cells at the letters' ink stay
empty, its points run on up to those, and what is brighter than a point
is struck up to three times as bright (never past full), most at the
ink. It gathers about the words, never in among them: between a line's
first letter and its last, and between two lines of a title, the band
only makes way, as it did (`among` in `js/clearing.js`), so a wide space
in a title is as clear as a narrow one. So what the pointer lifts wells
up along the upper and lower edges of the title and goes along it with
the pointer; away from the pointer the row is cleared as before (`GATHER`
in `js/ascii.js`; rows of the two lists only: about the caption on home,
where the band is struck at full strength, the same crowded the words).

The frame around the band is typed to match it (`js/frame.js`), on the
band's own grid and in its type (9 px Lekton, a character to a cell). The
axes are rulers, a dash to a column with `+` at the sixths, and the carets
riding them are inverted cells pointing into the band (`v`, `^`), stepping
from column to column. The name is lettered in one of the band's
characters (`x`), in cells of its own (0.6 em wide, narrower than the
band's, so its strokes close up), in a small face of capitals drawn for it:
five rows tall, every stroke a single cell wide, so it reads slender and
light (the plain name stays for screen readers; a name with a letter the
face lacks is drawn from Lekton's own capitals instead).
Navigation sits above the upper ruler. The background and palette
controls sit below the lower ruler. The name stays centered vertically
in the top margin.
The name develops as the intro ends, each cell rising through the characters to
its own, and a ripple spreads through it from where the pointer comes onto
it, out to both ends. Choices stand in
typed brackets (`[ Mono ]`), a highlighted row shows an arrow (`01 ->`),
a project's specs sit between typed rules, and the caption's cursor waits
after it. A panel's edge is typed too: broken bars (`¦`) down every row,
crossing the rulers in a `+`, with the panel's edge set on one of the
band's columns. The band's rows run on over the whole page, and everything
typed sits on them. The pointer's ring is typed in `+` after Nomad-1217's
[ASCII Circles](https://www.deviantart.com/nomad-1217/art/ASCII-Circles-36824821):
drawn into whole cells of the grid, so over the band its characters take
the place of the band's own (each is set on a cell of paper there; over
words it is the character alone, so the ring never blanks a letter out);
it keeps the old lens's elastic follow, squash and stretch, and sizes.
Without scripts the name and the frame stay plain.

When you point to a project or tab to it, the arrow, title and neighboring
rows change together over 160 ms. The field makes room for the title at
its destination from the start. Moving directly to another row gives the
field both changes together. A stationary pointer leaves keyboard focus in
control, even when tabbing scrolls the list.

A panel arriving fills
its place with the band's characters, cell by cell in a drift from the side
it comes from (from below on a phone, from the left when stepping back to
the project before), each cell stepping up through `.-:+*<xo#0%@` into
paper; then the panel shows and types itself in: its labels and heading key
by key, its specs with their rules typing out, its paragraphs printing a
line at a time (`js/wave.js`, `js/main.js`). A panel leaving is taken by
the same wave: as it passes, each cell blanks over the panel's words, then
steps back down through the characters into the page, so the words go
with the wave. Closing during an opening can run the wave back to its
starting point. Reopening the same panel mid-close also reverses the wave
and keeps the scroll position. Choosing another project mid-wave changes the destination
without printing the skipped project. Close, Prev and Next type together
as the wave finishes. The arrows grow a dash (`<--`, `-->`) without moving
the links. The intro's ruler types out a column at a
time, the rulers part a row at a time, and the frame's labels type in as
it ends. The caption is struck out, key by key from its end, when the
page leaves home, and types itself in again when you come back.

A change of theme is typed over the whole page (`js/wave.js`). A wave
spreads from the switch that was pressed, and each cell turns over as it
passes: up through the characters in the old ink on the old paper, until
it is nearly all ink, then down through them again in the new ink on the
new paper. However full of its light ink, a cell of the dark page stays
darker than any cell of the light one, so a cell grows lighter, or
darker, a step at a time all the way across. Where the band's own ground
shows (the band, as far as a panel open beside it), the cells are struck
on that ground, as each page has it, and elsewhere on the paper. Under
the wave the browser swaps the old page for the new (a view
transition whose opening grows from the switch, its edge always under
cells that are mid-turn), so both pages are exactly themselves on either
side. The wave covers the whole screen with every cell on the move, so
the GPU draws it; where the browser has no view transitions, or motion is
reduced, the palette changes at once.

What moves keeps a rhythm. A move made in whole characters shows every
one of its steps, so the curves those moves follow barely rest at either
end (`STEADY` in `js/frame.js`): on a curve that starts and ends at rest,
the first and the last step were each held for a quarter of a second, and
the ones next to them stuttered. A change of view sets off gently, too:
the band's framing, its opacity and its contrast each chase a lead that
chases the goal, so they start from rest and come to rest, where they
used to set off at their fastest. And a press during a change of theme is
not lost (the browser hands it to the page's root while the change is
drawn): it ends the change and goes to the control under it.

The site uses native WebGL, with no iframe, Three.js, React, or package runtime.
The alternate modes require WebGL 2. Slats additionally requires float
render targets for its pointer-driven fluid; unsupported modes are removed
from the cycle for that visit.
Waves remains the default/fallback.

The verification report and its screenshots (acceptance results, final
visual settings, resource counts, testing limits, and the measurements the
comments in the code refer to as `qa/README.md`) are kept beside the code in
`qa/`, which is not committed: GitHub Pages serves every committed file.

To add or edit a project, edit its `<article class="panel project" id="project-…">`
in `index.html`: `data-title` / `data-meta` are its index row (meta parts are
separated by ` - `), the article body is its panel, and the slug is the id
without `project-`. Index order follows document order.

## Blog

The **Blogs** list is the project index's twin: the same rows (a number,
the title, then the date and tags, and a line on what the post is about),
typed in the same way, with the band previewing each row's signature and
making way for it. A post opens on a sheet over the whole page, on every
screen: brought and taken by the same typed wave as a panel (from below,
as a panel comes on a phone), with rulers of its own, a caret on the top
one marking how far down you are, and Close, Escape or Back returning to
the list as it was left. The sheet is set out for the window it is read
in (see [How a post is set out](#how-a-post-is-set-out)). A post's
address is `/#/blogs/<slug>`.

What a post says is kept apart from the page's code, in `blog/`:

| File | Role |
|---|---|
| `blog/posts.js` | The list: an entry for each post (`slug`, `title`, `date`, `summary`, optional `tags`), newest first |
| `blog/<slug>/post.md` | The post's text, in Markdown |
| `blog/<slug>/…` | Whatever it shows: pictures, and its demos' modules |

To add a post: make its folder, write `post.md`, and add its entry at the
top of `blog/posts.js`. The row in the list, the count beside **Blogs**,
the sheet and the steps from post to post all follow from the entry. A
post's text is fetched the first time it is opened (or its row pointed
at), and the Markdown reader with it, so the page starts no heavier for
having posts.

The list is written by hand, so it is read with care: a slip in
`blog/posts.js` (a comma, a quote) leaves the page with no posts and a
warning in the console, not without its scripts, and an entry that can't
be listed (no title, or a slug that is taken or isn't letters, digits and
hyphens) is left out the same way. A list with nothing in it says so.

### How a post is set out

A post is written once and set out by the window it is read in. Nothing
in `post.md` says how; the rules are in `css/main.css` (the `Blog` block),
and `js/blog.js` makes the list of sections and measures code and tables.

Everything on the sheet stands on one of **three widths**, each inside
the next, worked out from the window:

| Width | What stands on it | How wide |
|---|---|---|
| The text's (`--prose`) | Paragraphs, headings, lists, quotes, and code and tables that fit | Three quarters of the sheet's width, but at least 76 characters where the sheet has them and never more than 100 |
| A figure's (`--media`) | Figures, demos, and code or a table the text's width can't hold | Halfway between the other two |
| The sheet's (`--full`) | Whatever is marked `wide`, and code or a table that needs it | All the sheet has for the post, up to four thirds of the longest line of text |

So a page ends on three lines and no others, and the steps between them
are even. Which width a thing has follows from what it is; the post only
says `wide`, and only where it wants to. A demo is marked in its tag
(below); a figure is written in HTML to be marked:
`<figure class="wide"><img src="…" alt="…" /><figcaption>…</figcaption></figure>`.
Code and tables are measured: a block of code takes the least width that
holds its longest line, a table the least that sets its rows on single
lines, and either scrolls sideways only when the widest won't do.

| Window | How the sheet is set out |
|---|---|
| Under 900 px wide: phones, upright tablets, narrow windows | One column in the middle: title, specs, summary, text. A wider thing reaches out evenly on both sides (on a phone all three widths are the screen's) |
| 900 px and wider | The title across the top. Under it, at the left, a slim rail with the specs and **Contents**, and the post beside it: text, figures and demos share their left edge and step out to the right |
| Wider than rail and post need (from about 1540 px) | The same, in the middle of the window, with the room left over on both sides |

- **Type.** The text is 15 px on a phone, 16.5 px in a 1536 px window,
  17.7 px at 1920 and 21 px at most (`--read`). Section headings are 1.3
  times the text and the title at most 2.1 times; code, captions and
  tables are set a size under it. All of them keep step as it grows.
- **A line of text** holds 76 characters in a small desktop window and
  lengthens with the window to 100 (in a 1536 px one), where it stays.
  A paragraph's last line is not left with a single word, where the
  browser can help it.
- **Contents.** The list in the rail is made from the post's `##`
  headings; two or more make a list. It marks the section being read, a
  line of it goes to its section, and it stays in place while the text
  scrolls (in a window at least 500 px tall).

To change the proportions, the numbers to turn are on `.panel.post`
(`--read`, and `--prose-min` and `--prose-max`: the line's least and
most, 38 and 50 times the type's size, which is 76 and 100 characters)
and on `.post-body` (`--rail` and `--gutter` in the 900 px rule, and the
`0.75` that sets the text against the sheet in `--full` and `--prose`).

`js/markdown.js` reads headings (`##` for a section, `###` under it),
emphasis, links, lists, quotes, tables, rules and fenced code (name the
language after the fence). A picture alone in a paragraph becomes a
numbered figure, its title the caption:
`![What it shows](picture.svg "The caption under it")`. Addresses are
taken from the post's own folder. A heading can be linked to from the
post's own text by its words (`[as said above](#from-light-to-ink)`).
Posts are trusted site content. The reader preserves authored HTML.

### Demos

A post can hold live demos. Each one loads a `.js` or `.mjs` module.
The loader checks that its resolved address is inside the post's folder
on this site. A demo can be embedded directly in the text.

```html
<post-demo src="light.js" title="A light, typed" wide>
An optional caption.
</post-demo>
```

`<post-demo>` (`js/blog.js`) is the frame: it names and numbers the demo,
gives it a stage, loads the module when the reader comes near, and tells
it when to run. A demo stands on a figure's width, and on the sheet's
when it is marked `wide` (see [How a post is set out](#how-a-post-is-set-out));
it is told its stage's width and told again when the window changes it.
The module exports one function:

```js
export default function mount(stage, demo) {
  // Fill `stage`, an empty element: a canvas, text, controls, anything.
  // demo.running    draw only while true: the sheet is open, the demo in view
  // demo.theme      "dark" or "light" (or style with var(--ink), var(--bg))
  // demo.width, demo.height   the stage, in CSS px
  // demo.watch(fn)  fn(demo) runs whenever any of those change
  // demo.reduced    the reader asked for less motion: show a still state
  //                 (as asked when the demo is made: it is made afresh
  //                 each time its sheet opens)
  // demo.signal     aborts when the demo is put away
  return () => { /* clean up */ };
}
```

A demo is put away when its sheet closes and made afresh when it opens
again, so nothing runs out of sight. The article's own styles stop at the
stage: a demo styles what it puts there, and inherits the page's face and
colors. Controls inside an element of class `demo-controls` take the
page's look (buttons in brackets, sliders as short rulers). A finger on
the stage still scrolls the sheet, and Escape still closes it.

The site has no build step, so there is no MDX; `<post-demo>` does its
job, a component in the middle of Markdown. A module can import whatever
it needs, a library from a CDN included: a React component, for one, is
rendered into the stage with `createRoot(stage).render(…)` and unmounted
in the cleanup.

## Keeping it light

What the page costs while it is open is the band's animation, and little
else. What keeps that down, and what to keep in mind when changing it:

- **Frames.** A background at rest draws at most about 105 times a second
  (every other frame on a 120 Hz screen). The typed screen draws on every
  frame on which a picture changes, or on which its cells' light is still
  following one (the light follows gradually). The flower field's own
  cells keep no light to follow, so with it alone in view the screen
  draws only the frames the field draws: half of them at rest on a 120 Hz
  screen (`unlit` in `js/ascii.js`). Hidden tabs draw nothing, and
  neither does the band while a sheet covers it.
- **Points.** Waves draws only the rows of its plane that can be in sight
  (`rowsInSight` in `js/field.js`). Seen from above, under the lists and
  the panels, that is about half of them; on home all of them can be, and
  all are drawn. The picture is the same point for point: the rule rests
  on the most the surface can rise or sink (`WAVE_MOST`), so change the
  wave's shader and that bound together. Which rows is worked out when
  what it rests on changes, not on every frame; the pointer's lift and a
  ripple change by a hair a frame for seconds, so their share of the
  bound is rounded up to half a unit, and the answer stands meanwhile.
- **The flower field.** Its picture is drawn at three quarters of a texel
  to a CSS px (its finer type asks for that much), some 1,900 flowers at
  rest, each six ribbons at the most and a square; the flowers are handed to the GPU
  as sixteen numbers each, and how each stands (grown, swaying, leant by
  a gust) is worked out there from those and the clock, so a frame costs
  the page a few uniforms. Which flowers are in reach is worked out again
  only when the camera has drifted past what was handed over, every few
  seconds; a stem's lean is worked out only for the gusts that are
  blowing, and nothing is worked out for a leaf a flower does not have.
  In a window of 1536 x 696 at 125% it keeps the GPU 23% busy, where
  Waves keeps it 23% busy, both at 120 frames a second; the page's own
  work is 41 ms in a second against 36. At 1440 x 800 x2 the typing is
  four times the pixels: 33%, Waves 25%, still 120 frames a second.
  Mono, with its light and the two passes that give near things their
  room, costs what Color does to within two points of the GPU (measured
  side by side: 30.6% and 31.5% on a day when Waves took 29.9%).
  Its programs and its strip of characters are built when it is first
  chosen, so the page starts no heavier than it did.
- **Scrolling a post.** On a screen between 1 and 1.5 device px to a CSS
  px (Windows at 125%, say) the browser, left to itself, scrolls a
  post's sheet on the main thread, and paints and rasters the whole sheet
  again at every step. There the sheet's scroller is given
  `will-change: scroll-position` (the `Blog` block of `css/main.css`),
  which moves the scrolling to the compositor: some 30 frames lost in a
  slow scroll through the first post became 6 (a fast fling loses what it
  lost). It has a price that is seen: text scrolled so is smoothed in
  grays, where without the hint the browser smooths that sheet's text in
  grays or in colored subpixels by turns, as the window's height falls.
  That was chosen. And the compositor sets what it scrolls on the
  screen's pixels in its own way: at some places of a scroll a paragraph
  or two stand one device pixel lower than they did. At 1 and under
  the text is in subpixels at every size of window and is left as it is;
  from 1.5 up the browser does all this by itself. Two other ways were
  tried and dropped: an opaque background on the scroller (it keeps
  subpixel text at 1, but lost as many frames as before there, and turned
  gray text into subpixel text at 1.25), and the same hint on the side
  panels (their text is short: nothing gained that could be measured).
- **Nothing ticks for nothing.** The caption's cursor blinks on a timer
  (`blink` in `js/main.js`), not as a CSS animation: a running animation
  has the browser work out the page's styles again on every frame, on
  every view, whether anything changes or not. Prefer a timer or a
  one-shot transition for anything that changes a few times a second.
  (A timer has to ask about reduced motion itself, and each time: the
  stylesheet stops every animation the moment that is turned on, and the
  cursor's timer does the same.)
- **What runs seldom is never warm.** The clearing measures a row's words
  the first time it is pointed at, 10 to 20 ms (`measure` in
  `js/clearing.js`; a word that stands as it stood at one of its last two
  measures gets that one's result back, so a row pointed at again, or the
  readout while a list scrolls under it, costs next to nothing).
  A new branch inside its loops, taken for a list's rows only, had the
  browser throw its compiled loops away the first time a row was met:
  10 ms more, in the very task a pointer or a closing post waits on. What
  is added to such a function goes after its loops, in a function of its
  own (`among`), and is timed where it runs, not in a loop of its own.

## Font

One typewriter voice throughout: [Lekton](https://github.com/google/fonts/tree/main/ofl/lekton),
drawn after Olivetti typewriter faces at ISIA Urbino (SIL OFL 1.1). Regular and
Bold are subset to Latin by `fonts/build.py`.

## Run locally

The scripts are ES modules, so open the site through any static server
(not `file://`), e.g.:

```
npx http-server -p 4173 -c-1 .
```

## Credits

Slats and Topography are adapted from the official
[React Bits source](https://github.com/DavidHDev/react-bits) (Slats is its
Micro Slats):
[Micro Slats](https://github.com/DavidHDev/react-bits/blob/main/src/content/Backgrounds/MicroSlats/MicroSlats.jsx)
and [Topography](https://github.com/DavidHDev/react-bits/blob/main/src/content/Backgrounds/Topography/Topography.jsx).
The ports retain their shaders, wave/terrain math, and pointer/click effects,
with monochrome ink, page-controlled framing, and shared lifecycle integration.
Micro Slats' OGL wrappers are replaced with native WebGL calls. The upstream
MIT + Commons Clause notice is retained in `js/LICENSE-react-bits.txt`.

Flower Field is drawn after a photograph of wild flowers at night that
was supplied as a reference. The photograph is not part of the site: its
blooms were the models for the field's flowers, and the field's colors
are read from it. The field's camera (its forward drift, and how its
lens widens on a tall band) follows Topography's. How its flowers come
up under the pointer and give way to a gust was judged against motion
references that were supplied: two screen recordings of growth that
follows a pointer, and the meadow of Touch Grass
(https://github.com/MNishaz/Touch-Grass). Nothing of them is part of the
site.

Some design and composition ideas come from Keita Yamada's Portfolio: https://p5aholic.me/
The typed (ASCII) backgrounds take their idea from Dragonfly's site: https://dragonfly.com/
The ThreeJS animation got its ideas and is referenced from: https://codepen.io/Callum-Martin/pen/KoaMgM
The elastic cursor idea comes from: https://codepen.io/gusevdigital/pen/MWxyXRa
The cursor's typed ring follows Nomad-1217's ASCII Circles: https://www.deviantart.com/nomad-1217/art/ASCII-Circles-36824821
Hope you enjoyed the design!
