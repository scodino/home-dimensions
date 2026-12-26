# Home Dimensions

Architectural dimensions for floor plans in Sketch.

## Install

1. Double-click `Home Dimensions.sketchplugin`. Sketch installs it.
2. In Sketch, open the menu Plugins > Home Dimensions > Open Home Dimensions. The shortcut is Ctrl Shift D.

## First steps

1. Open the Units tab. Set the scale. 1 point = 1 cm is the default.
2. Or calibrate: draw a line over a wall you know, select it, type its real length, press Set scale.
3. Select a wall or a piece of furniture. Press Width, Height or Both.

## Measure between any two points

Sketch has no safe way for a plugin to catch clicks on the canvas. So you use Sketch's own Line tool.

1. In the Measure tab, turn on "Turn every new line into a dimension".
2. Press L in Sketch and draw. Sketch does the snapping. Shift locks the angle.

Keep the window open while you do this. You can also draw lines first and press Convert selected lines.

## Shortcuts

All use Ctrl Shift plus a letter.

| Key | Action |
| --- | --- |
| D | Open the window |
| W, H, B | Width, height, both |
| L | Turn lines into dimensions |
| G | Gap between 2 layers |
| C | Chain along a wall |
| A | Room area |
| U | Update all |

## Every feature

### Measure tab

- **Width, Height, Both**: measures each selected layer.
- **Side and Distance**: where new dimensions go. Automatic picks a free side.
- **Rotated layers**: the true length along the layer, or the outer box.
- **Convert selected lines**: turns lines you drew into dimensions. The line is replaced.
- **Measure line, keep it**: adds a dimension next to a line and leaves the line.
- **Place it beside the line**: puts the dimension next to the points, not on them.
- **Gap between 2 layers**: select exactly 2 layers.
- **Chain along a wall**: select several layers, or one shape with corners. You get each part and the total.
- **Room area**: select a closed shape. L-shapes and holes work.

### Style tab

- **Preset**: Subtle, Technical and Bold are built in. They cannot be renamed or deleted. Type a name and press Save to make your own.
- **Text**: font, weight, size, color, background, text before and after, and position.
- **Line**: color, opacity, thickness, dashes.
- **Ends and ticks**: arrow, slash, dot or none, with size. Ticks on or off, with length.
- **Extension lines**: on or off, length, gap from the wall, and how far they pass the line.
- **Placement**: side, distance, and space between dimensions.
- **Apply style**: choose New ones only, Selected, or All + new. Nothing changes until you press it.

### Units tab

- **Scale**: 1 point = any number of mm, cm, m, in or ft.
- **Calibrate**: select a line and type its real length. You can type 251, 2.51 m or 8' 2 3/4".
- **Labels**: unit, decimals, rounding, decimal point or comma, inch fractions, show the unit, keep zeros.
- **Second unit**: shows two units, such as 251 cm / 8' 2 7/8".
- **Area**: unit and decimals.
- **Use for new documents**: makes these settings your default.

### Manage tab

- **Act on**: Selected, This page, or Whole document.
- **Update, Show, Hide, Lock, Unlock, Reset position, Remove, Select all**.
- **Manual label**: type your own text and press Set. It is flagged in red. Use size brings the real size back.
- **Move to**: changes the side of the selected dimensions.
- **List**: every dimension on the page. Click one to go to it. Flags show Manual label, Source deleted, Moved by hand and more.

## Good to know

- Dimensions do not follow your drawing by themselves. After edits, press Update after changes, or Ctrl Shift U.
- You can drag a dimension. It stays where you put it. Reset position undoes that.
- Dimensions are normal layers in a group. They export like everything else.
- Changes you make by hand to the layers inside a dimension are lost at the next update. Use the Style tab instead.
- The scale and units are saved in the document. Presets are saved on your Mac.

## Troubleshooting

- **The menu is missing.** Quit Sketch and open it again. Then look in Sketch's plugin settings and check that Home Dimensions is on.
- **A shortcut does nothing.** Another plugin or macOS may use it. The same command is in the menu.
- **A label shows the old size.** Press Ctrl Shift U. If it still does not change, it may be a manual label. Press Use size in the Manage tab.
- **"Source deleted" is shown.** The measured layer is gone. The dimension keeps its last size. Remove it if you do not need it.
- **New lines do not convert.** Keep the window open. Check that "Turn every new line into a dimension" is on. The new line must stay selected and must be straight.
- **Part of a dimension is cut off.** It falls outside a frame that clips. Make the frame larger, or choose another side.
- **Room area does not work.** The shape must be closed.
- **The window stays empty.** Close it and open it again. If that fails, run the self-test.

## Remove the plugin

Remove it in Sketch's plugin settings. Your dimensions stay in your documents as normal layers.

## Check that it works on your Mac

Choose Plugins > Home Dimensions > Run Self-Test. It opens a new test document and takes about 10 seconds. Your own documents are not touched. Close the test document without saving.
The result is saved in `~/Library/Caches/home-dimensions-selftest/results.json`.

## For developers

- `node tools/build.js` builds the plugin.
- `node --test test/*.test.js` checks the maths and layout.
- `node tools/engine-test.js` runs the plugin on Sketch's document engine without opening Sketch.
- `node tools/window-test.js` opens the real window. `test/ui.e2e.js` clicks through every tab.
