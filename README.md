# 🌌 AstroFly – 3D camera flight through astrophotos

Turns a **starless image** and a **star mask** (e.g. from StarNet++,
StarXTerminator or PixInsight) into an animated 3D camera flight that makes
the viewer feel like they are traveling through space toward the nebula or
galaxy.

The app runs entirely in your browser – **no installation required**,
your images never leave your computer (all processing happens locally,
nothing is uploaded).

## ✨ Try it online

**https://michaeld1988.github.io/AstroFly/**

Example flights & updates: [@astrofly_app on Instagram](https://www.instagram.com/astrofly_app/)

Chrome or Edge recommended – they support the fastest, frame-perfect MP4
export. Safari exports MP4 via a compatibility mode (realtime recording).
**Firefox is not supported** – video rendering/export does not work reliably
there; the app shows a prominent warning and recommends Chrome/Edge.

**Videos you create are yours** – use them anywhere (social media, YouTube,
client work), credit is appreciated but not required
([@astrofly_app](https://www.instagram.com/astrofly_app/)).

**No images at hand?** Click **"✨ Try it with a demo image"** – it loads a
bundled Orion Nebula (starless + star mask, photographed by Michael Döhler)
so you can experience the 3D flight in seconds, even on your phone.

The layout is **mobile-friendly**: on narrow screens the preview sits on
top and the control panel scrolls below it. For serious work (16-bit TIFFs,
4K export) a desktop browser is still recommended.

The interface is available in **English and German** – switch with the
EN/DE toggle at the top left (your choice is remembered; the app follows
your browser language on first visit).

**New to AstroFly?** The app starts in **Easy mode**: load your two images,
pick one of eight one-click style presets (3 for nebulae, 3 for galaxies,
2 for star clusters), choose duration and aspect ratio, export – done.
Switch to **Pro mode** anytime for every individual control.

## 🆕 New in December 2026

- **New depth engine (cloud objects):** the nebula is split into separate
  clouds, each with its own depth. Clouds keep their shape and move against
  each other, dark clouds float in front of the glow behind them. More
  parallax without stretching the image; two new flight presets (deep orbit,
  deep dive)
- **Look controls grouped like in Lightroom:** Light, Color, Effects,
  Detail, Optics. New: color temperature and tint, lifted blacks, split
  tone, depth haze, halation, anamorphic flares, letterbox bars, nebula
  flow, reddening behind dust, starlight on the nebula, and a 35 mm film
  look preset
- **Title card:** the object name fades in at the start of the video like a
  film title, in landscape and portrait
- **Camera:** inertia in flight plans, two new easing curves, cuts between
  waypoints, four new story presets
- **Install as an app:** AstroFly can be installed (PWA) and keeps working
  offline after the first visit; only catalog queries need the internet
- **Export:** colors in the file match the preview (BT.709), and 21:9 in 4K
  now exports as MP4
- One image with stars is enough: AstroFly can separate the stars itself
  (simple method for wide fields)
- **Object names keep working when SIMBAD is down:** if none of the SIMBAD
  servers answers, the names come from the NGC/IC and Sharpless catalogs
- **Backup file for projects:** save all projects with their images and your
  own presets in one `.astrofly` file and load it in another browser, on
  another device or at a new address of AstroFly
- **Plate-solve files from more programs:** AstroFly now reads the `.wcs` and
  `.ini` files ASTAP writes, compressed FITS and very long FITS headers, and
  says clearly when a file contains no solution
- **Plate solving inside AstroFly:** no solved file needed anymore. Enter the
  object in your image (M 42, NGC 7000, Horsehead …) or its coordinates and
  AstroFly works out position, scale and rotation from the stars. FITS files
  that carry the telescope position need no input at all. Only coordinates go
  to the catalog server, never your image
- **XISF files from PixInsight:** load them directly as starless image, star
  mask or single image, in all standard compressions. The image position in
  the file is enough for AstroFly to plate-solve the image itself
- **Automatic plate solving:** tick the box below the load buttons and AstroFly
  solves the image right after loading. Coordinates from the file header are
  filled in for you; if the file has none, AstroFly asks for the object

## 🆕 New in October 2026

- **Galaxies spin in 3D:** galaxies are detected automatically (several per
  image) and rotate rigidly in their own tilted disc plane; the round core
  (bulge) stays round, the disc can be rendered as a real 3D disc with stars
  orbiting through the arms, plus an orbit flight around the galaxy
- **Clean real star shapes:** every star is cut cleanly from your own star
  mask (no more ghost blobs from neighbouring stars)
- **Diffraction spikes and Airy disks** for a telescope look, optional
- **Volumetric nebulae:** glow, structure and dust in separate depth layers
- **AI depth map** (Depth Anything, runs in your browser) to mix with the
  automatic depth
- **Cinematic camera moves:** Kubrick push, reveal, vertigo (dolly zoom),
  Hubble flythrough, Interstellar drift, handheld, crane, spiral dive, arc
  shot and diagonal flight from the left or right edge; reverse flight
- **Image quality:** filmic tone mapping, multi-level bloom, film grain,
  blue-noise dithering and supersampled export
- Faster and more reliable Gaia catalog queries (ESA archive with fallback)

## Run locally

Download the repository and open `index.html` in your browser – that's it,
no build step required.

In Pro mode the control panel is organized into **six groups** on a vertical
rail (Projects · Image · Camera · Look · Data · Export), each with its own
sub-tabs – Camera, for example, holds Flight, Flight plan and Galaxy. Every
sub-tab shows a handful of core controls, everything else sits behind
"Advanced" expanders, and explanation texts open on demand via the small "?"
buttons. The active group and the Easy/Pro choice are remembered.

A status band above the preview shows what is currently active (flight plan,
mirroring, Gaia matching and so on); clicking a chip jumps straight to the
control behind it. Running catalog queries (Gaia/SIMBAD) appear as a status
overlay on the preview, and the render button sits in a fixed footer that is
always in reach. On phones the whole panel becomes a sheet you pull up over
the preview.

**Comfort features:** undo and redo for every setting (Ctrl+Z / Ctrl+Shift+Z,
60 steps), hold Shift while dragging a slider to move in steps ten times
smaller, tap a slider's value to type it in, changed controls are marked with
a dot and can be reset per group, and a guided tour explains the basics on
first start. A **style code** turns your current settings into a short block
of text you can copy, share and paste back in.

## Usage

1. **Load images** – select a starless image and a star mask as TIFF, FITS,
   XISF, PNG or JPG, or drag & drop them (16-bit TIFF and 8/16/32-bit integer
   or float FITS and XISF are supported, mono or RGB). **Bonus:** if a loaded FITS
   contains a plate-solve solution in its header (e.g. solved in Siril,
   PixInsight or ASTAP before export), AstroFly picks it up automatically –
   the Gaia matching and object detection in the Science tab are then ready
   without loading a separate WCS file. Or click the
   **demo button** to load the bundled Orion Nebula example
   (`demo/`, © Michael Döhler).

   **Linear star masks are stretched automatically:** if your star mask
   comes straight from stacking (linear, not yet stretched in Siril or
   PixInsight), AstroFly applies an iterative, color-preserving asinh
   stretch – moderate strength per pass, stopping automatically once the
   histogram target is reached, so bright stars don't blow out and star
   colors stay exactly as they are (RGB is scaled proportionally to the
   luminance ratio). Already-stretched masks are detected by the same
   criterion and pass through nearly unchanged; you can also tick
   *"Star mask is already stretched"* to skip the stretch entirely, and the
   *stretch intensity* slider controls how far the stretch goes.

2. **Depth map** – computed automatically from the brightness of the starless
   image: bright nebula regions appear "closer" to the camera.
   *Smoothing* softens the map, *Invert depth* flips the effect.
3. **Camera & animation**
   | Control | Effect |
   |---|---|
   | Flight mode | **Toward the nebula** (classic zoom flight) or **lateral drift** – the camera glides across the image at constant zoom while near regions and stars pass by faster (parallax), like a slow sideways space flight |
   | Flight direction | Direction of the lateral drift (0–360°); a click on the preview sets the center of the path |
   | Zoom | Start framing (initial magnification) – in lateral mode, more zoom also allows a longer travel range |
   | Speed | How fast the camera flies into the image (lateral mode: how far it travels) |
   | Acceleration | Ease in & out, accelerate only, decelerate only, or linear (constant speed) – plus a strength slider |
   | 3D effect | Strength of the parallax (depth impression) |
   | Depth range | How much near and far regions differ in flight speed |
   | Rotation | Camera roll during the flight (°/s) |
   | Rotate framing | Static rotation of the crop (0–360°) |
   | Shift framing horizontal/vertical | Moves the visible crop within the image – e.g. when your object sits outside the default center crop; automatically clamped to the image edges, so no black borders can appear |
   | Tilt horizontal/vertical | Tilts the camera – near regions shift relative to far ones (tilt parallax) |
   | Camera sway | Slow circling tilt motion (main axis 0–360°, tempo, randomness for an organic path) – continuous, without visible back-and-forth reversals |
   | Directional tilt | The camera slowly tips in a chosen direction (0–360°) over the whole flight – a one-way ramp instead of rocking, which continuously strengthens the parallax depth cue; seamless there-and-back in loop mode |
   | Duration | Length of the video (5–60 s) |
   | Fade in/out | Black-to-image and image-to-black fade, adjustable 0–3 s (0 = off) |
   | Loop mode | Camera flies in and seamlessly back out – perfect for endless loops on social media |

   **Flight plan** (Camera group) replaces the single flight with your own
   sequence of waypoints. Set a view in the preview, store it as a waypoint,
   and give each leg its own duration, hold time and easing curve. The
   waypoints sit on a timeline under the preview – drag a diamond to change
   how long a leg takes, click one to jump to it, and each waypoint carries a
   thumbnail of its framing. Steering to a waypoint and then changing the
   view offers an **Apply** button right in the image, so you can correct a
   waypoint without rebuilding it. A pan that zooms at the same time is
   guided so that the movement stays even on screen instead of creeping at
   the start and rushing at the end.

   **Projects** (first group) save your whole session into the browser –
   images, plate-solve solution, Gaia data, every setting and the flight
   plan – so you can pick a project back up later exactly where you left it.
   Custom presets deliberately store none of that: they carry settings only.

   **🧪 Experimental** (marked with an "Experimental" badge – these features
   may still produce visible artifacts): **Galaxy spin** (Camera group, Galaxy sub-tab) rotates only the region around a
   click-set spin center (radius, soft edge falloff) – with adjustable
   differential rotation (inner faster, like a real galaxy) and an ellipse
   option for inclined galaxies; foreground stars do not rotate. An optional
   brightness mask (independent of the parallax depth map, with its own
   smoothing) confines the spin to the bright galaxy structure. A red mask
   overlay (Photoshop-style, auto-shown while picking the center, never
   exported) visualizes exactly where and how strongly the spin acts.

   In the **Data group**: **Real star distances (Gaia)** – load a plate-solved
   version of your image (a FITS solved by ASTAP, PixInsight or Siril, or an
   astrometry.net `.wcs` file) and AstroFly matches your detected stars
   against the **ESA Gaia DR3 catalog** (via the CDS VizieR API), assigning
   each matched star its real measured distance. The 3D star layers then
   follow the actual, log-compressed depth of the sky instead of random
   depths; unmatched stars keep their random layer. As soon as the matching
   finishes, real distances and real star colors are switched on
   automatically. A **scientific mode** (unlocked at a
   match rate of 75 % or higher, reported in the status line) shows only
   stars with a real Gaia distance at their true depth and hides everything
   else. Matched stars can also take their **true colors** from the measured
   Gaia color index, and a **proper-motion time lapse** lets them drift along
   their real measured trajectories (e.g. 200,000 years compressed into your
   clip). Requires an internet connection for the
   catalog query – only sky coordinates are transferred, never your image.

   More experimental options: stars inside the galaxy-spin region can
   **rotate along with the galaxy**; **object at true depth** treats the
   image as one rigid distant object so all stars pass in front of it;
   **nebula hides stars behind it** dims stars that sit deeper than the
   nebula by its local density, so they visibly disappear behind clouds and
   re-emerge during a flyby; and
   with a plate-solve solution loaded, AstroFly can **identify the objects
   in your field via SIMBAD** (CDS) and render an info card (distance, size,
   stars, age for popular objects) plus labeled markers that follow the
   camera directly into the exported video – objects known mainly by their
   proper name (like the North America Nebula) are resolved to their catalog
   number automatically. Known multi-part complexes are recognized as a
   region: if parts of e.g. the Veil Nebula are in the field, the info card
   describes the whole Cygnus Loop while the labels still mark the parts –
   a dropdown lets you pick what the card shows (region or any single
   object), and each label row has a small slider to adjust its ring size.
   Six label designs are available (editorial line, glass pill, HUD frame,
   micro typography, focus ring, classic) via the label-style dropdown;
   your choice is remembered.

   **Zoom target:** simply **click** the preview – the camera pans slowly
   toward that point over the whole flight while zooming in (following the
   chosen acceleration curve, seamless in loop mode). The click is
   depth-aware, so it lands exactly on the object you aimed at.
   Double-click resets the target to the image center.

   **Preview size:** the 🔍 slider below the preview scales the viewport
   (40–100 %); your choice is remembered. The **spacebar** starts and stops
   the preview playback.
4. **Stars**
   | Control | Effect |
   |---|---|
   | Layer spread | How strongly the stars are randomly distributed across depth layers |
   | Distance to nebula | Base depth of the stars relative to the starless image (far ↔ near) |
   | Depth layers (count) | Snap stars onto a set number of discrete depth layers (∞ = continuous random depths) |
   | Star parallax | How strongly the stars move relative to the nebula zoom (up to 600 %) |
   | Twinkle | Strength of the star twinkle |
   | Twinkle speed | Tempo of the twinkle (10–300 %) |
   | Size / Brightness / Saturation | Adjust the appearance of the stars (20–300 % / 0–300 % / 0–200 %) |
   | Generated stars | Adds up to 3000 synthetic stars with a realistic brightness distribution (many faint, few bright) and natural star colors – ideal for lateral flights or sparse star masks; also works without a star mask |
   | 🎲 Reshuffle layers | Rolls a new random distribution of the star layers (and of the generated stars) |
5. **Effects & look**
   **Presets:** Neutral (default, all off), Cinematic, Deep Space,
   Dreamy Glow, Monochrome and Hyperspace – each sets all look controls to
   a matched cinematic style; every control remains individually adjustable
   afterwards.
   | Control | Effect |
   |---|---|
   | Bloom | Glow around bright stars and nebula cores |
   | Motion blur | Radial/tangential blur along the flight motion – optionally on the stars only: each star is then drawn as a streak along its own flight path, proportional to its actual speed (near stars streak long, far stars stay point-like), while the nebula stays tack-sharp |
   | Warp | Stars race past the camera with color fringing and streaks – hyperspace feeling |
   | Vignette | Cinematic edge darkening |
   | Exposure | Brighter/darker (±2 stops) |
   | Contrast | Global contrast |
   | Saturation | Color intensity of the whole image |
   | Clarity | Local contrast (negative = soft Orton glow) |
   | Structure | Fine-detail enhancement (multi-scale local contrast) – brings out more real detail at native resolution, no AI involved |
   | Sharpness | Fine detail sharpening |
6. **Aspect ratio** – 1:1, 16:9, 21:9, 4:3, 5:4 or 9:16 (portrait, e.g. for reels).
   By default the crop is automatically kept inside the real image area, so
   rotation, tilt and drift can never reveal mirrored borders (most visible
   at 21:9); untick *"Keep the crop inside the real image"* for a wider
   framing that accepts mirrored edges.
7. **Export** – choose a resolution and click **"Export video"**.
   The video is rendered and saved automatically as a file
   (MP4 in Chrome/Edge, otherwise WebM). The file name is derived from
   your starless image (with "starless" stripped) and can be overridden
   in the file-name field.
8. **Feedback** – found a bug or have an idea? Use the feedback buttons to
   open a pre-filled [GitHub issue](https://github.com/michaeld1988/AstroFly/issues)
   or an email draft. Technical details (browser, GPU) are included
   automatically; nothing is ever sent without your action.
   Example flights and updates are posted on
   [Instagram (@astrofly_app)](https://www.instagram.com/astrofly_app/).

## How the 3D effect works

- A **depth map** (smoothed, contrast-stretched luminance) is generated from
  the starless image. While zooming in, "near" regions scale
  disproportionately (`zoom^f(depth)`), which creates the parallax of the
  nebula.
- The **individual stars are detected** in the star mask (blob detection) and
  rendered as glowing particles, each with its own random depth. As a result,
  the stars pass the viewer at different speeds during the flight – like a
  real journey through a star field, including subtle twinkling.
- The effects run as a **GPU post-processing chain**: the scene is rendered
  into a framebuffer, bloom comes from a bright pass + Gaussian blur at
  quarter resolution, motion blur from multi-sampling along each pixel's
  motion vector (zoom radial, rotation tangential, camera travel).

## Tech

- Pure HTML/CSS/JavaScript, WebGL2 rendering, no build tools.
- TIFF decoding via [UTIF.js](https://github.com/photopea/UTIF.js)
  (`vendor/UTIF.js`, incl. `pako` for deflate-compressed TIFFs).
- Video export via WebCodecs (frame-by-frame offline rendering, guaranteed
  smooth 30 fps, muxed with `mp4-muxer`/`webm-muxer`) with MediaRecorder
  (`canvas.captureStream`) as fallback.
