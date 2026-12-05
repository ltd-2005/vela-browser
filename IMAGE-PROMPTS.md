# Vela artwork

The image slots on the landing page are filled with 2D vector concept screens of the Vela interface. Each one is a standalone SVG in `assets/img/`, transparent so the section tint behind it shows through. Text inside them is converted to outlines (Geist and Geist Mono), so they render the same everywhere and need no font loading.

No AI image generator is needed any more, so the earlier photo prompts have been dropped.

## The 33 screens

| File | Shows |
| --- | --- |
| `coast.svg` | Hero window article art, a winter coastline |
| `ari-panel.svg` | Ari side panel with a sourced answer (Meet Ari scene) |
| `stack-cite.svg` | Article with Ari citing the line it used |
| `stack-form.svg` | Ferry booking filled in, confirm left to you |
| `stack-memory.svg` | History search matched by meaning |
| `stack-reader.svg` | Reader view with Ari folded into the edge |
| `m-morning.svg` to `m-night.svg` | The six moments of a day: brief, research outline, lunch menus, visa form, weekend plan, dark reader |
| `s-study.svg`, `s-travel.svg`, `s-work.svg`, `s-home.svg`, `s-make.svg` | The five Spaces |
| `cmp-before.svg`, `cmp-after.svg` | Reader compare slider |
| `team.svg` | Shared roadmap board with four teammates (21:9 slot) |
| `r-engine.svg`, `r-ml.svg`, `r-a11y.svg`, `r-dev.svg` | Careers hover previews |
| `g-lofoten.svg` to `g-apartments.svg` | Seven shared-space gallery shots |
| `download.svg` | Vela on laptop, tablet and phone |
| `film.svg` | Launch film in a dark player |

## Editing

- Palette: ink `#0F1B2D`, ember `#F2552C`, ember soft `#FFE4DA`, mist `#F4F7FC`, line `#E4EAF3`, night `#0E1627`.
- To swap a screen, replace the file with the same name, keeping the aspect ratio of its slot (for example 600x800 for tall cards, 800x500 for the Ari stack, 1050x450 for the team strip).
- A slot can also take a PNG or JPG: change the `src` in `index.html`.
