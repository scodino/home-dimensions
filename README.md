# Home Dimensions

Adds measurements to floor plans in Sketch. No technical knowledge needed.

![The Style tab](docs/window-style.png)

## Install

1. Double-click `Home Dimensions.sketchplugin`. Sketch installs it.
2. In Sketch, open the menu Plugins > Home Dimensions > Open Home Dimensions. The shortcut is Ctrl Shift D.

## First steps

1. Open the Units tab. Say how big your drawing is in real life. 1 point = 1 cm is the default.
2. Not sure? Draw a line over a wall you know and select it. Type its real length and press Set for me.
3. Go to the Measure tab. Click a wall or a sofa in your drawing. Press Width, Height or Both.

## Measure between any two points

Sketch has no safe way for a plugin to catch clicks on the canvas. So you use Sketch's own Line tool.

1. In the Measure tab, turn on "Turn every line I draw into a measurement".
2. Press L in Sketch and draw. The line snaps to corners and edges. Shift locks the angle.

Keep the window open while you do this. You can also draw lines first and press Turn a line into a measurement.

## Shortcuts

All use Ctrl Shift plus a letter.

| Key | Action |
| --- | --- |
| D | Open the window |
| W, H, B | Width, height, both |
| L | Turn lines into measurements |
| G | Space between 2 objects |
| C | A wall, piece by piece |
| A | Room area |
| U | Update all |

## Every feature

### Measure tab

- **Width, Height, Both**: measures each selected object.
- **Where it goes**: the side and the distance. Auto picks a free side. This is saved straight away.
- **Tilted objects**: measure along the object, or straight across.
- **Looks**: your saved looks come first, then the built-in ones. Click one to use it on the selected measurements. With no measurement selected, it is used for new ones. The measurement stays on the same side.
- **Copy this look**: select one measurement and press it. Then select others and click Copied look. The copy is kept until you quit Sketch or copy another.
- **Save this look**: keeps the look of the selected measurement under a name you choose.
- **Turn a line into a measurement**: replaces a line you drew.
- **Measure a line and keep it**: puts the measurement beside the line.
- **Put it next to the line, not on top of it**: for lines you turn into measurements.
- **Space between two objects**: select exactly 2.
- **A wall, piece by piece**: select several objects, or one shape with corners. You get each size and the total.
- **Room area**: select a closed shape. L-shapes and holes work.

### Style tab

The close-up at the top shows a measurement about 3 times larger. Point at a setting and the part it changes lights up.

- **Pick a look**: Subtle, Technical and Bold are built in. Save as a new look keeps your own. You can rename, change and delete your own looks.
- **Showing**: select a measurement and the tab shows its look. With nothing selected, it shows how new ones will look.
- **Number**: font, size, boldness, color, place, a color behind it, and words before or after.
- **Line**: color, thickness, strength, dashes. Strength 100 is solid.
- **Ends of the line**: arrow, slash, dot or none. Short bar at each end adds a small bar that is always centered on the line.
- **Guide lines to the wall**: thin lines that show which part is measured. Choose how close they get to the wall and how far they stick out past the line.
- **Position**: side, distance from the wall, and space between measurements.
- **Use it for**: Selected, All, or Only new ones. The orange button says exactly what will happen. Nothing changes until you press it.

### Units tab

- **How big is your drawing in real life**: 1 point = any number of mm, cm, m, in or ft.
- **Use a wall you know**: type 251, 2.51 m or 8' 2 3/4".
- **How sizes are written**: unit, digits after the point, parts of an inch, a second unit such as 251 cm / 8' 2 7/8".
- **Rounding and room area**: rounding steps and direction, point or comma, zeros at the end, area unit.
- **Use for new documents**: makes these settings your default.

### Edit tab

- **Update all measurements**: press it after you move or resize something.
- **Your own text**: replaces the number. It is marked in red. Real size brings the number back.
- **Move it to**: changes the side of the selected measurements.
- **List**: every measurement on the page. Click one to go to it. Marks show Your own text, Object was deleted, Moved by hand and more.
- **Hide, lock or remove**: for the selected ones, this page, or all pages. Put back in place undoes your own moving.

## Good to know

- Measurements do not follow your drawing by themselves. After changes, press Update all measurements, or Ctrl Shift U.
- You can drag a measurement. It stays where you put it. Put back in place undoes that.
- Measurements are normal layers in a group. They export like everything else.
- Changes you make by hand to the layers inside a measurement are lost at the next update. Use the Style tab instead.
- The real-life size and units are saved in the document. Your looks are saved on your Mac.

## Troubleshooting

- **The menu is missing.** Quit Sketch and open it again. Then look in Sketch's plugin settings and check that Home Dimensions is on.
- **A shortcut does nothing.** Another plugin or macOS may use it. The same command is in the menu.
- **A label shows the old size.** Press Ctrl Shift U. If it still does not change, it may be your own text. Press Real size in the Edit tab.
- **"Object was deleted" is shown.** The measured object is gone. The measurement keeps its last size. Remove it if you do not need it.
- **New lines do not convert.** Keep the window open. Check that "Turn every line I draw into a measurement" is on. The new line must stay selected and must be straight.
- **Part of a measurement is cut off.** It falls outside a frame that clips. Make the frame larger, or choose another side.
- **Room area does not work.** The shape must be closed.
- **The ends do not look centered.** That is the guide line, which only goes toward the wall. Turn guide lines off in the Style tab. The short bars are always centered.
- **The guide lines disappeared.** The measurement is too close to the wall. Move it further away, or make Space next to the wall smaller.
- **The window stays empty.** Close it and open it again. If that fails, run the self-test.

## Remove the plugin

Remove it in Sketch's plugin settings. Your measurements stay in your documents as normal layers.

## Check that it works on your Mac

Choose Plugins > Home Dimensions > Run Self-Test. It opens a new test document and takes about 10 seconds. Your own documents are not touched. Close the test document without saving.
The result is saved in `~/Library/Caches/home-dimensions-selftest/results.json`.

## For developers

- `node tools/build.js` builds the plugin.
- `node --test test/*.test.js` checks the maths and layout.
- `node tools/engine-test.js` runs the plugin on Sketch's document engine without opening Sketch.
- `node tools/window-test.js` opens the real window. `test/ui.e2e.js` clicks through every tab.
