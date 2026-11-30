field rooms · standalone preview
================================

Open index.html over http (any static server; nothing to build). Everything it shows is listed in manifest.json.

manifest.json
  title, line ..... the page title and the small line at the top
  palette ......... ink (dark ground) and paper (soft warm off-white). The two tones of the two-tone option.
  groups .......... the three sets: id, title, view, mode, hold (seconds a frame holds in watch) or fps (step)
                    view "set"   every item is one room / still, played one after another
                    view "reels" every item is a clip made of frames, picked from a strip, scrubbed or animated
  items ........... one object per piece of material

  item fields
    group   which set it belongs to (a group id)
    type    "room" | "still" | "sequence" | "placeholder"
    title   shown under the frame
    src     image path (relative to this folder). For a sequence: a pattern, e.g. media/archive/rim/{nn}.webp
            ({n} = 1, 2, 3 ...   {nn} = 01, 02, 03 ...   {nnn} = 001, 002, 003 ...)
    frames  sequence only: a number (with a src pattern) or a list of image paths
    rate    sequence only, optional: source frames per second, used for the timecode in the caption
    note    optional small text, e.g. "stand-in still"
    slot    optional label for material still to come, e.g. "field recording: forest — to come".
            Shown in the caption; on a placeholder (or when src is missing) it is shown on the frame.
    fit     "cover" (rooms default) or "contain" (everything else)
    visual  placeholder only: "grain" makes the slot a slowly moving grain (used for the white noise room)
    audio   optional audio path. If any item has one, a sound button appears (off by default; fades in and out).

To drop real material in: copy the file into media/, then change that item's src (and remove its note / slot),
or turn a placeholder into a room, still or sequence by changing its type and adding src.

Options by address: ?g=rooms|moon|archive  ?i=<frame number from 0>  ?r=<clip number from 0>  ?tone=two|colour  ?pause=1

Keys: left / right step, space plays or pauses, p present, t two-tone.
