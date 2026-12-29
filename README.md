# Home Dimensions

Add measurements to floor plans in [Sketch](https://www.sketch.com). Click a wall, a room or a sofa, press a button, and its real size appears next to it.

It is made for people planning a home, not for architects. The window uses plain words, shows a large preview, and explains every setting.

![Sketch with a measured apartment on the left and the Home Dimensions window on the right](docs/in-sketch.png)

*Page 1 of the [demo file](demo/Home%20Dimensions%20Demo.sketch) open in Sketch, with the plugin window next to it. Every measurement was made by the plugin.*

## Contents

- [What it does](#what-it-does)
- [What you need](#what-you-need)
- [Install](#install)
- [Quick start](#quick-start)
- [The demo file](#the-demo-file)
- [Measure tab](#measure-tab)
- [Style tab](#style-tab)
- [Units tab](#units-tab)
- [Edit tab](#edit-tab)
- [Menu and shortcuts](#menu-and-shortcuts)
- [How measurements behave](#how-measurements-behave)
- [Problems and answers](#problems-and-answers)
- [Update or remove the plugin](#update-or-remove-the-plugin)
- [Words used here](#words-used-here)
- [For developers](#for-developers)
- [License](#license)
- [Credits](#credits)

## What it does

![Every kind of measurement](docs/demo-examples.png)

- **Measures** width, height, tilted objects, the space between two objects, a whole wall piece by piece, room area, and the distance between any two points.
- **Shows real sizes** in millimeters, centimeters, meters, inches, feet, or feet and inches. It can show two units at once.
- **Finds a free spot.** Automatic measurements avoid your drawing and each other.
- **Looks the way you want.** Change the font, colors, lines, arrows and distances. Save your favorite looks and use them again with one click.
- **Updates in one click** after you change the plan.
- **Uses normal Sketch layers.** Measurements export and print like everything else. People without the plugin can see them too.

## What you need

- A Mac with Sketch 2025.1 or newer. The plugin was built and tested with Sketch 2026.4.2.
- A floor plan drawn in Sketch. The plugin measures shapes and lines. It can't read sizes from a photo or a scan, but you can [trace one](#start-from-a-scan-or-a-photo).

## Install

1. [Download Home Dimensions](https://github.com/scodino/home-dimensions/releases/latest/download/home-dimensions.sketchplugin.zip).
2. Open the ZIP file. You get **Home Dimensions.sketchplugin**.
3. Double-click that file. Sketch installs it.
4. In Sketch, choose **Plugins > Home Dimensions > Open Home Dimensions**, or press <kbd>Ctrl</kbd> <kbd>Shift</kbd> <kbd>D</kbd>.

If the menu is missing, quit Sketch and open it again.

## Quick start

1. **Say how big your drawing is.** Open the **Units** tab. At first, 1 point in Sketch is 1 cm in real life. If your drawing is different, see [Set the real size](#set-the-real-size).
2. **Pick something.** Click a wall, a room or a piece of furniture in your drawing.
3. **Measure it.** In the **Measure** tab, press **Width**, **Height** or **Both**.
4. **Did you change the plan?** Press <kbd>Ctrl</kbd> <kbd>Shift</kbd> <kbd>U</kbd> to update every measurement.

## The demo file

Open [the demo file](demo/Home%20Dimensions%20Demo.sketch) to see how it works or to practice. On its GitHub page, press the download button on the right. It has three pages:

1. **Finished plan**: the apartment at the top of this page.
2. **Try it yourself**: the same apartment without measurements, with 8 short steps to follow.
3. **Examples**: every kind of measurement and the three built-in looks.

![Page 1 of the demo file, a small apartment with measurements](docs/demo-plan.png)

You can open it without the plugin. You need the plugin to change the measurements.

![The practice page with 8 steps](docs/demo-practice.png)

## Measure tab

<img src="docs/window-measure.png" width="380" alt="The Measure tab">

The line under the tabs always shows what is selected. If something can't be measured, the message at the bottom says why.

### Width, Height, Both

Select one or more objects and press a button. Each object gets its own measurement.

The size is that of the shape itself. The thickness of its border is not included.

### Where it goes

Open this to choose where new measurements appear. Changes here are saved straight away.

| Setting | What it does |
| --- | --- |
| Side | Top, Bottom, Left or Right. **Auto** picks a free side for you. A width can only go to the top or bottom, and a height to the left or right. If the side does not fit, the plugin picks one. |
| Distance from the object | The space between the object and the measurement. If something is in the way, the measurement moves further out. |
| Tilted objects | **Measure along the object** gives its true size. **Measure straight across** gives the space it takes up from left to right or top to bottom. |

### Looks

<img src="docs/window-looks.png" width="380" alt="Looks in the Measure tab">

A look is a saved style: font, colors, lines, ends and distances. Your own looks come first, then the built-in ones.

- **Use a look**: select one or more measurements and click a look. With no measurement selected, the look is used for new measurements.
- **Copy a look**: select one measurement and press **Copy this look**. Select other measurements and click **Copied look**. The copy is kept until you quit Sketch or copy another one.
- **Save a look**: select one measurement, press **Save this look…** and give it a name. It is then there in every document.

Using a look here keeps each measurement on the same side. It can still shift a little, because the distance is part of the look.

These three are built in:

![Subtle, Technical and Bold](docs/demo-looks.png)

### Measure between two points

Use this for anything that is not an object, like the distance from a door to a window.

1. Turn on **Turn every line I draw into a measurement**.
2. Press <kbd>L</kbd> in Sketch and draw a line from one point to the other. Hold <kbd>Shift</kbd> to keep it straight.
3. The line turns into a measurement.

Keep the window open while you do this. Closing it turns the option off. Turn it off before you copy or paste lines, or the copies turn into measurements too.

The measurement replaces the line and sits exactly where you drew it. Turn on **Put it next to the line, not on top of it** to move it to the side.

Two buttons work with lines you already have:

- **Turn a line into a measurement** replaces the selected lines.
- **Measure a line and keep it** leaves the line and puts the measurement beside it.

Both need straight lines.

### Space between two objects

Select exactly two objects, like a sofa and a table.

- Objects side by side get the space between them. If they are diagonal, you get both directions.
- If one object is inside the other, like a bed in a room, you get the distance to the nearest wall in each direction. This works in L-shaped rooms too. If it touches a wall, you get the space on the other side.
- Objects that overlap or touch have no space between them, so the plugin tells you.

### A wall, piece by piece

Select the walls, doors and windows along one side. You get the size of each piece and the total. It also works with several rooms in a row, or with one shape that has corners.

**Direction of the pieces** is worked out for you. Choose **Left to right** or **Top to bottom** if you want the other one.

### Room area

Select the shape of the room. L-shapes, curves and holes work. The shape must be closed.

If the middle of the room is taken, the area goes to the nearest free spot.

## Style tab

<img src="docs/window-style.png" width="380" alt="The Style tab">

The close-up at the top shows a measurement about 3 times larger. Point at any setting. A short text explains it, and most settings light up the part they change.

**Which look am I seeing?** With a measurement selected, you see the look of that measurement. With nothing selected, you see how new ones will look.

**Nothing changes until you press the orange button.** First choose who gets the look:

| Use it for | What happens |
| --- | --- |
| Selected | Only the measurements you selected change. |
| All | Every measurement in the document changes. New ones will look the same. |
| Only new ones | Nothing in your drawing changes. New ones get this look. |

**Cancel changes** goes back to how it was.

### Your own looks

Click a look to load it. Change what you like, then press **Save as a new look…**. New measurements use it from then on.

You can also change, rename or delete your own looks. Click one first and the buttons appear. Deleting asks for a second click. It does not change the measurements that use it. The three built-in looks can't be changed.

### Number

<img src="docs/style-number.png" width="380" alt="Settings for the number">

| Setting | What it does |
| --- | --- |
| Font, Size, Boldness, Color | How the number looks. |
| Place | Above the line, in the line, or below it. |
| Color behind the number | Puts a colored box behind the number, so you can read it on a busy drawing. |
| Words before, Words after | Text added to every number, like "approx." |

### Line

<img src="docs/style-line.png" width="380" alt="Settings for the line">

| Setting | What it does |
| --- | --- |
| Color | The color of the line, its ends and the guide lines. |
| Thickness | How thick the lines are. |
| Strength | 100 is solid. Lower numbers make the lines fade. |
| Dashed line | Draws the main line as dashes. You choose how long they are. |

### Ends of the line

<img src="docs/style-ends.png" width="380" alt="Settings for the ends of the line">

| Setting | What it does |
| --- | --- |
| Symbol | Arrow, slash, dot or none. |
| Symbol size | How big the symbol is. |
| Short bar at each end | A small bar across each end. It marks where the measurement starts and stops, and is always centered on the line. |

### Guide lines to the wall

<img src="docs/style-guide.png" width="380" alt="Settings for the guide lines">

Guide lines are the thin lines between the wall and the measurement. They show which part is being measured.

| Setting | What it does |
| --- | --- |
| Show guide lines | Turns them on or off. |
| Reach all the way to the wall | Turn it off to choose a short length instead. |
| Space next to the wall | A small empty space, so the lines don't touch the wall. |
| Stick out past the line | How far they continue beyond the measurement line. |

If something is in the way, the guide lines stop before it. Both ends then stop at the same height, so they match.

### Position

<img src="docs/style-position.png" width="380" alt="Settings for the position">

| Setting | What it does |
| --- | --- |
| Side | The side of the object the measurement goes on. |
| Distance from the wall | The space between the wall and the measurement line. |
| Space between measurements | The space between two measurements on the same side. |

## Units tab

<img src="docs/window-units.png" width="380" alt="The Units tab">

### Set the real size

Every size is worked out from one thing: how big 1 point in Sketch is in real life. Pick the way that suits you.

- **You know it.** Type it next to **1 point in Sketch =**, choose the unit and press **Apply to this document**. If you drew a 4 m wall 400 points long, 1 point is 1 cm.
- **You don't know it.** Use a wall you know:
  1. Draw a line over that wall and select the line.
  2. Type how long the wall really is. You can type `251`, `2.51 m` or `8' 2 3/4"`.
  3. Press **Set for me**.

A number without a unit uses the unit you chose under **Show sizes in**. Leave out the sign for thousands: type `2500`, not `2,500`.

### Start from a scan or a photo

1. Drag the picture into Sketch.
2. Draw a line over one wall you know, and use **Set for me**.
3. Draw shapes over the rooms and measure those.

A flat scan works best. A photo taken at an angle gives wrong sizes.

### How sizes are written

| Setting | Example |
| --- | --- |
| Show sizes in | `2510 mm`, `251 cm`, `2.51 m`, `98.8 in`, `8.2 ft` or `8' 2 7/8"` |
| Digits after the point | `2.5 m` or `2.51 m` |
| Parts of an inch | Whole inches, or down to 1/64. Only shown for feet and inches. |
| Write the unit after the number | `251 cm` or `251` |
| Show a second unit too | `251 cm / 8' 2 7/8"` |

Under **Rounding and room area**:

| Setting | What it does |
| --- | --- |
| Round to steps of | Type 5 to round sizes to the nearest 5. Type 0 to turn it off. Feet and inches use **Parts of an inch** instead. |
| Rounding | Normal, always up, or always down. |
| Decimal sign | `2.51` or `2,51` |
| Keep zeros at the end | `2.50` instead of `2.5` |
| Room area in | Square meters, feet, centimeters or inches. Automatic follows your unit. |
| Area digits after the point | How exact the room area is. |

**Apply to this document** saves the settings in this document and updates all its measurements. **Use for new documents** makes them your starting point from now on. Documents that already have measurements don't change.

## Edit tab

<img src="docs/window-edit.png" width="380" alt="The Edit tab">

### Update all measurements

Measurements don't change by themselves. After you move or resize something, press this button or <kbd>Ctrl</kbd> <kbd>Shift</kbd> <kbd>U</kbd>.

### The selected measurement

- **Use my text** replaces the size with your own words. It then stays the same when the plan changes, so the window marks it in red.
- **Real size** brings the number back.
- **Move it to** puts the selected measurements on another side. It tells you if a side is not possible.

You can also double-click a number in your drawing and type. The plugin treats that as your own text.

### The list

The list shows every measurement on the page. Click one to select it and go to it. Some have a mark:

| Mark | Meaning |
| --- | --- |
| Your own text | You replaced the number. It won't follow the drawing. |
| Object was deleted | The measured object is gone. The last size is kept. |
| Copy, not linked | You copied a measurement. The copy keeps its size and follows no object. |
| Can't measure now | The object changed and can't be measured this way anymore. The last size is kept. |
| Moved by hand | You dragged it. It stays where you put it. |
| Hidden, Locked | It is hidden or locked in Sketch. |

### Hide, lock or remove

First choose **Selected**, **This page** or **All pages**. Then press a button.

- **Hide** and **Show again** are handy when you want a clean picture of the plan.
- **Lock** stops you from moving a measurement by accident.
- **Update sizes** updates only the ones you chose.
- **Put back in place** undoes your own moving and **Move it to**, and finds an automatic spot again.
- **Remove** deletes them. Undo brings them back.

## Menu and shortcuts

Everything is under **Plugins > Home Dimensions**. All shortcuts use <kbd>Ctrl</kbd> <kbd>Shift</kbd> and a letter.

| Shortcut | Command | What it does |
| --- | --- | --- |
| D | Open Home Dimensions | Opens the window |
| W | Width | Measures the width |
| H | Height | Measures the height |
| B | Width and Height | Measures both |
| | Length of Line | Measures a line and keeps it |
| L | Turn Lines into Measurements | Replaces the selected lines |
| G | Space Between 2 Objects | Measures the space |
| C | Wall, Piece by Piece | Each piece and the total |
| A | Room Area | The area of a closed shape |
| | Set Real Size from a Line… | Asks how long the selected line really is |
| | Write Your Own Text… | Replaces the size with your text |
| | Update Selected | Updates the selected ones |
| U | Update All | Updates the whole document |
| | Select All on This Page | Selects every measurement on the page |
| | Show, Hide and Lock | Show, hide, lock or unlock all of them |
| | Put Selected Back in Place | Undoes your own moving |
| | Remove Selected, Remove All | Deletes measurements |
| | Run Self-Test | [Checks the plugin on your Mac](#check-that-it-works-on-your-mac) |

## How measurements behave

- **You decide when they update.** Moving a wall does not change the numbers until you press Update.
- **You can drag them.** A measurement stays where you put it, also after an update. **Put back in place** undoes that.
- **They are normal layers.** Each measurement is a group called "Dimension 251 cm" or "Area 12 m²".
- **Change the look in the window, not by hand.** Colors or fonts you change directly on the layers are lost at the next update.
- **They only avoid each other when placed automatically.** Lines you draw and measurements you drag stay where you put them, even on top of something.
- **Keep an object and its measurement on the same page.** If you move the object to another page, the link is lost.
- **Your own layers are safe.** If you add something inside a measurement's group, an update leaves it alone.
- **Your own text follows its piece.** In a wall measured piece by piece, your text moves along when you put the doors and walls in another order.
- **Where things are saved.** The real size and units are saved in the document with the first measurement. Your looks are saved on your Mac, so they are there in every document.

## Problems and answers

| Problem | What to do |
| --- | --- |
| The menu is missing | Quit Sketch and open it again. Then check in Sketch's plugin settings that Home Dimensions is on. |
| All sizes are wrong | Set the real size of your drawing in the [Units tab](#set-the-real-size). |
| One number shows an old size | Press <kbd>Ctrl</kbd> <kbd>Shift</kbd> <kbd>U</kbd>. If it stays the same, it may be your own text. Press **Real size** in the Edit tab. |
| A shortcut does nothing | Another plugin or macOS may use it. The same command is in the menu. |
| New lines don't turn into measurements | Keep the window open and check that the option is on. The line must be straight and must stay selected. |
| Part of a measurement is cut off | It falls outside a frame that hides what is outside. Make the frame bigger or choose another side. |
| Room area does not work | The shape must be closed. In a group, double-click the group and select the room shape inside. |
| The guide lines are missing | The measurement is too close to the wall. Make **Distance from the wall** bigger or **Space next to the wall** smaller. |
| The ends don't look centered | Guide lines only go toward the wall. Turn them off and keep the short bars, which are always centered. |
| A measurement is far from its object | Everything closer was taken. Choose another side, or drag it where you want it. |
| The window stays empty | Close it and open it again. If that does not help, run the self-test. |

### Check that it works on your Mac

Choose **Plugins > Home Dimensions > Run Self-Test**. It opens a new test document and takes about 10 seconds. Your own documents are not touched. Close the test document without saving.

The result appears at the bottom of Sketch. The details are saved in `~/Library/Caches/home-dimensions-selftest/results.json`. Please include them if you report a problem.

## Update or remove the plugin

**Update:** Sketch tells you when there is a new version. You can also download it again and double-click the new file. Then quit Sketch and open it again. To use the improvements on old measurements, press **Update all measurements**.

**Remove:** use Sketch's plugin settings. Your measurements stay in your documents as normal layers.

## Words used here

| Word | Meaning |
| --- | --- |
| Measurement | The line, its ends, the guide lines and the number together |
| Look | A saved style you can use again |
| Guide lines | Thin lines between the wall and the measurement. Architects call them extension lines. |
| Short bar | The small bar across each end. Also called a tick. |
| Point | Sketch's unit of size. The Inspector shows sizes in points. |
| Object | Anything you can select in Sketch: a shape, a line, a group |

## For developers

No packages are needed to build. You need Node, Python 3 and Sketch in the Applications folder.

```sh
node tools/build.js              # builds Home Dimensions.sketchplugin
node --test test/core*.test.js   # units, geometry, styles and layout
node tools/engine-test.js        # the plugin on Sketch's document engine, without opening Sketch
node tools/window-test.js        # opens the real window
node tools/release.js            # makes the files for a release
PW=<folder> node test/ui.e2e.js  # clicks through every tab
PW=<folder> node tools/demo.js   # makes the demo file and the pictures in this manual
```

All tests except the first also need Apple's command line tools, and so does the last command. For the last two, `PW` is a folder with `playwright-core` in its `node_modules`. A Chromium headless shell from Playwright must be installed.

| Folder | What is in it |
| --- | --- |
| `src/core` | Units, geometry, styles and layout. Pure functions that know nothing about Sketch. |
| `src/sketch` | Reads the drawing, creates and updates layers, menu commands and the self-test |
| `src/ui/panel.html` | The window |
| `demo` | The demo file and the script that draws it |
| `docs` | The pictures in this manual |
| `test`, `tools` | Tests, the build and the test program |
| `vendor` | Two small libraries, included as they are |

The preview in the window and the layers in Sketch use the same layout code. The plugin has no clickable canvas tool, because that would need private parts of Sketch that can crash or damage documents. It uses Sketch's own Line tool instead.

The window pictures were made in a test browser. The plan pictures come from Sketch's own exporter.

## License

Home Dimensions uses the [MIT license](LICENSE). You can use, change and share it, as long as you keep the license text with it.

## Credits

The window uses [sketch-module-web-view](https://github.com/skpm/sketch-module-web-view) and [mocha-js-delegate](https://github.com/mathieudutour/MochaJSDelegate). Their licenses are in the `vendor` folder.

Home Dimensions is an independent project. It is not made by or connected to Sketch.
