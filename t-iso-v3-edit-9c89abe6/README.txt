silent sounds of the in between
field rooms, one preview.

Open index.html over http. Nothing to build.

The sky, the seven rooms, and the corner constellation are the rooms build.
The archive (photos, films, clips, treatments, the water depth) is the field rooms player.
1bit lays a paper field over the living sky. Bright and contrast are the round dials.

Nav options, in the corner pill, also ?nav=A ?nav=B ?nav=C ?nav=D (D is the default)
  A  tap a room. the dial is only a picture.
  B  drag the dial. it snaps, and ticks.
  C  tap the corner stars. dials are bright and contrast.
  D  slide from room to room.

Titles and hints live in copy.js.
Hold a caption to edit it here. The room names stay as they are.

?room=1 to 7 opens on that room. ?look=1bit opens in 1bit.

---- the editable build (ii) ----

This folder is the field rooms site with an editable library. It lives inside ii: the tiny ii mark is the way in.
No build step. Open it over http (a file:// open also works for the pictures, but http is the sure way).

Run it on a Mac (one line, from the folder that holds index.html):
  (sleep 1; open "http://localhost:8080/?owner=1") & python3 -m http.server 8080
Or double-click run-mac.command.

How to edit the library, in plain sentences:
1. Open the page with ?owner=1 on the end (run-mac.command already does this). On your own computer the edit button shows by itself.
2. Open photos, films or clips. Hold the edit button for about a second to unlock. Hold the lock button to lock again.
3. While it is unlocked: drop images or video onto the page, or press choose files. Drag the dotted handle to reorder. Click a title or caption to retitle it. Press the three dots on a row to tag it by room or theme, put it in the cycle, tie it to other items, or set its tier.
4. Remove takes an item out of every room, sheet, player, tag, cycle and link at once. Open removed to bring it back everywhere it was, or to delete it for good.
5. Tiers: held back, inspiring from, public. Visitors only ever see public and approved items. New items start held back.
6. Your edits are saved in this browser straight away. To make them the site's own, open save and share, press export library.json, and put that file in this folder in place of library.json. Export zip also carries the files you added (put media/added/ in the folder too). Import takes a library.json back in.
7. Photos open on a wall: hold a picture while unlocked and a round x appears; press it to remove the picture everywhere (undo shows for a few seconds).
8. Media is a private project archive of clips and films with filters. Go deeper opens the full archive; pick the in and out of a piece and add that part to the project. archive-full.json beside library.json feeds the full archive.

The eight rooms: space (the lead), light, film, photography, objects, sound, interface, words. Open them from the ii mark: tap ii, then rooms. A room with nothing approved yet is shown quietly as ready.

Controls: left slider is intensity, right slider is dimmer. The J moon is the menu dial: hold it and turn toward a word, let go to pick; drag it to move it (it stays); hold it longer to open the jurors drawer. On touch, two fingers held still for about a second also open it. Keyboard: hold J for about a second for the jurors drawer, T for tune. They never fire while you type.

config.js holds the switches: constellation (true or false), jurors (true or false), uiSound (true or false).
The page is noindex. Environments are always 9:16; on a wide screen the page stands in a tall 9:16 column (add ?wide=1 to skip).
