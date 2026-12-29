# ATI palette: accepted exceptions

The colours live in `src/styles/theme.css`. Nine of the twelve ATI Default roles match the reference exactly. (The Grievance portal keeps its equivalent in `src/app/globals.css`; here it is `theme.css`, loaded by `main.scss`.)
These three differ on purpose, as decided by the product owner:

| Role | ATI Default | This app | Why |
| --- | --- | --- | --- |
| Sidebar background | `#FFFFFF` | `#008240` (Primary) | The navigation is green. The logo block above it stays white. The selected item is Primary dark with a white bar on its left edge. |
| Warning / pending | `#FAA819` | `#FFDB00` (Gold) | Warning and pending surfaces use Gold with dark text. |
| Highlight line | `#FAA819` | not used | Gold is used instead. |

Rules that go with these:

- Info, Warning and Gold are only ever backgrounds, with dark text on top.
- Success `#009147` is for graphics and borders, not for small text. Use Primary dark for text on white or light tint.
- Control borders use the `control` token (3:1 on white); unmet or helper text uses `muted` (4.5:1).
- Red 600 and Red 700 are the same Danger colour, so hover on a red button darkens with `hover:brightness-90`.
