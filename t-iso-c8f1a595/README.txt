field rooms · standalone preview
================================

Open index.html over http (any static server; nothing to build). Everything it shows is listed in manifest.json.

manifest.json
  title, line ..... the page title and the small line at the top
  treatments ...... the dial's steps, in order (see below)
  rooms ........... the environment rooms used to filter the library: id and label
  palette ......... ink (dark ground) and paper (soft warm off-white). The two tones of the two-tone option.
  groups .......... the library's types, as tabs: id, title, view, mode, hold (seconds a frame holds in watch) or fps (step)
                    rooms ... the environment rooms themselves, played one after another
                    photos .. photographs and renders (view "set": one after another)
                    films ... film stills, one reel per film (view "reels": picked from a strip, scrubbed or animated)
                    clips ... video clips as extracted frames, plus placeholder slots (view "reels")
                    "filter": false hides the room filter for a group
  items ........... one object per piece of material

  item fields
    group   which set it belongs to (a group id)
    type    "room" | "depth" | "photo" | "still" | "sequence" | "film" | "clip" | "placeholder"
    rooms   which environment rooms it belongs to (ids from rooms): forest, water, rain, wind, sky, night, moon,
            land, light, noise, elsewhere. The chips under the tabs filter the current type by room.
    title   shown under the frame
    src     image path (relative to this folder). For a sequence: a pattern, e.g. media/archive/rim/{nn}.webp.
            For a clip: the clip itself (an mp4); it is linked from the caption as "clip", and its frames are in frames.
            ({n} = 1, 2, 3 ...   {nn} = 01, 02, 03 ...   {nnn} = 001, 002, 003 ...)
    frames  sequence / film: a number (with a src pattern), a list of image paths, or an object
            { "src": "media/films/x/{nnn}.webp", "count": 56 } (extracted frames of a clip)
    treatment   optional: the treatment this item opens in (an id from treatments)
    treatments  optional: a list of ids, to limit which treatments the dial offers for this item
    rate    sequence only, optional: source frames per second, used for the timecode in the caption
    note    optional small text, e.g. "stand-in still"
    slot    optional label for material still to come, e.g. "field recording: forest — to come".
            Shown in the caption; on a placeholder (or when src is missing) it is shown on the frame.
    fit     "cover" (rooms default) or "contain" (everything else)
    visual  placeholder only: "grain" makes the slot a slowly moving grain (used for the white noise room)
    audio   optional audio path. If any item has one, a sound button appears (off by default; fades in and out).

To drop real material in: copy the file into media/, then change that item's src (and remove its note / slot),
or turn a placeholder into a room, still or sequence by changing its type and adding src.

Water (type "depth"): a made scene, no media needed. A depth line on the left edge, the stage (drag up or down), the
mouse wheel, [ and ] keys, or the four labels (surface, surface line, underwater, deep) set how deep you are; the depth
eases there slowly. At the surface: a crescent moon, its path on dark water and slow rings. Through the surface line.
Under it: muted light and soft caustics. It follows the treatments like any other item.
  depth   starting depth, 0 (surface) to 1 (deep)         hold   seconds it stays in watch (a number)
  sounds  a list of sound slots that crossfade with depth, each: label, slot, src (optional), fade [from, to], dir "out" or "in"
          Without a src the slot is shown as "to come". With a src it plays (once sound is on) and crossfades as you go down.
          The water room has "surface field recording" (out) and "hydrophone underwater" (in).

Treatments (the dial on the right edge of the frame, or the label at the top right, or the up / down keys)
  Each item remembers its own. Slide the dial, or tap it / the label to step. A change dissolves slowly; the page's own
  two tones follow it. Defined in manifest.json under "treatments": id, label, kind, stops (colours, dark to light), ui.
    original ............ the frame as it is
    1-bit two-tone ...... ordered dither into two tones only (ink and soft warm off-white)
    moonlight ........... luminance through soft blue to off-white
    safelight red ....... luminance through deep red
    frame-scrub archive . the frame with its gate and number, plus a contact strip of the item's frames to scrub
  kind is "original", "dither" (first and last stop), "ramp" (all stops) or "archive".

Clips: the mp4 files in media/ are small silent copies; their frames were taken from them (one every 2 s for the long
excerpt, 3 to 6 a second for the short ones). To add a clip, put the frames in media/clips/<name>/ and add an item of
type "clip". To add a film's stills, put them in media/stills/<name>/ and add an item of type "film".

Options by address: ?g=rooms|photos|films|clips  ?room=<room id>  ?i=<frame number from 0>  ?r=<clip number from 0>  ?t=<treatment id>  ?pause=1

Keys: left / right step, up / down or t step the treatment, [ and ] depth in water, space plays or pauses, p present.
