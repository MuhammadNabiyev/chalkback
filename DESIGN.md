# Chalkback design

Direction: **the marking pen**. A teacher's red pen finds what is wrong; a highlighter marks what to look at. The whole product is that gesture, done to a class in real time. Not a chalkboard, not a literal sheet of paper: a flat, warm neutral surface, near-black ink, one marker red, one highlighter.

Scene that decides every choice: a classroom, daylight, a projector washing out dark colours, a student at the back who must read the join code from 8 metres. So the teacher's live view is light, high contrast and very large; the student's phone page is tiny, system-font and fast.

## Colour

| Token | Value | Use |
|---|---|---|
| `--ink` | `#15171c` | text, primary buttons, bar fills |
| `--ink-2` | `#4a4f5a` | secondary text (7:1 on paper) |
| `--paper` | `#f0f3f4` | page (a cool off-white, not cream) |
| `--paper-2` | `#e2e7ea` | sunken areas, tracks |
| `--line` | `#cdd4d8` | hairlines |
| `--red` (dominant) | `#d8321f` | brand, the weak spot, destructive; white text on it is 4.8:1 |
| `--red-deep` | `#a8200f` | red text on paper, pressed red |
| `--hi` (accent) | `#e3ee45` | the join code, the highlighter swipe, selection, "this one" |
| `--ok` | `#1e7b55` | only the answer-key tick in the editor |

Red means "look here / not understood", never decoration. Highlighter marks the thing a person must read next.

## Type

- Display: **Literata** (variable, optical size). Warm, bookish, strong at 96 px; headings, numbers on the board, the wordmark.
- Interface and content: **Onest**. Latin, Latin Extended (Azerbaijani ə ı ş ç ğ ö ü) and Cyrillic, so a worksheet in any of English, Azerbaijani or Russian renders in the same face as the chrome.
- Student page: the system UI font, on purpose. No webfont is worth a 3G round trip.
- Numerals on the board are tabular.

## Size

Teacher live view is built for a projector: join code `clamp(5rem, 11vw, 11rem)`, question percentages 3.5 rem+, prompts 1.5 rem+. Everything else follows a 1.25 scale from 17 px.

## Motion

One authored moment: the percentage and bar of a question move when new answers arrive (NumberFlow, 600 ms ease-out). Nothing else animates except focus and press states. `prefers-reduced-motion` turns even that off.

## Rules we hold ourselves to

- No native `<select>`, date or time inputs. Radix primitives only.
- No cards for structure: rules (hairlines) and whitespace. No side stripes. No gradient text. No emoji as icons (Lucide, one stroke weight).
- Real copy only.
