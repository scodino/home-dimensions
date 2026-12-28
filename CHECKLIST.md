# Checklist

Checked on 2026-12-26 with Sketch 2026.4.2.

- **Done** means built and passing in automated tests on Sketch's document engine.
- **Done, check in Sketch** means built, but the last proof needs the real app.
- **Fallback** means replaced by the option you named.

On 2026-12-28 the window was redesigned in plain words. A dimension is now called a measurement, a preset is a look, a tick is a short bar, and extension lines are guide lines.

## Scale and units

| Requirement | Status |
| --- | --- |
| Scale per document, default 1 pt = 1 cm | Done |
| Separate display unit | Done |
| Decimals, rounding, unit, point or comma, fractions, dual units | Done |
| Calibrate from a line | Done |
| Scale or units update every label | Done |

## Measuring

| Requirement | Status |
| --- | --- |
| Width, height or both | Done |
| Free tool by clicking twice | Fallback: Line tool, then convert. Needs private Sketch parts that can crash or damage documents. |
| Snapping and Shift | Fallback: these come from Sketch's Line tool. Check in Sketch. |
| Gap between 2 layers | Done |
| Chain with total | Done |
| Room area, any shape | Done |
| Rotated: true length or box | Done |

## Appearance

| Requirement | Status |
| --- | --- |
| Text options and readable angle | Done. Check text fit in Sketch. |
| Line options | Done |
| Ends with size | Done |
| Ticks: on/off, length | Done. Ticks have no offset of their own. They sit on the ends of the line. |
| Extension lines: on/off, length, offset | Done |
| Presets: save, apply, rename, delete, 3 built in | Done |
| Apply to selected, all or new | Done. "All" also sets the style for new ones. |

## Placement

| Requirement | Status |
| --- | --- |
| Side and distance | Done |
| Never cover the drawing or each other, ignore unrelated layers | Done for lines and labels placed automatically. Dimensions you draw or drag stay where you put them. |
| Short spans | Done |
| Manual offsets survive updates | Done |

## Managing

| Requirement | Status |
| --- | --- |
| Update all or selected, deleted sources | Done |
| Select, show/hide, lock, remove | Done |
| Each action is one undo step | Done, check in Sketch. The self-test tests it. |
| Manual label, flagged | Done |
| Native, grouped, named layers | Done |
| Normal export | Sample exported with Sketch's exporter. Check in Sketch. |
| Groups, frames, nested layers | Done |

## Window

| Requirement | Status |
| --- | --- |
| One window, 4 sections, live preview | Done. The real window was opened by a test program, not by Sketch. |
| Menu items and shortcuts | Done, check in Sketch. No clash with Sketch's own menu. |
| Settings saved in the document, presets across documents | Done, check in Sketch after a restart. |
| Clear messages | Done |

## How to work

| Requirement | Status |
| --- | --- |
| Check version, read current docs first | Done |
| Prototype window and free tool, report first | Not done as asked. Feasibility was studied, but reported late. |
| Build in stages, commit after each | Not done as asked. All commits were made at the end, split by part. |
| Pure functions with tests | Done |
| Never touch existing .sketch files | Done |

## Done when

| Requirement | Status |
| --- | --- |
| Tests pass | Done |
| Installed | Done. Copied into the Sketch plugin folder. |
| Has run in Sketch on a scratch document | Not done. Opening apps is blocked here. Run the self-test. |
| Checklist and README | Done |
