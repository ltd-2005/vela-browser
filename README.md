# Vela landing page

A publish-ready landing page for **Vela**, a fictional AI browser made by the fictional company **Fieldglass Labs**. Vela's built-in assistant is called **Ari**.

## Run it

It is a static site with no build step. Open `index.html` directly, or serve the folder:

```bash
python3 -m http.server 8000
# then visit http://localhost:8000
```

To publish, push the folder to GitHub and turn on GitHub Pages (Settings, Pages, deploy from the main branch, root folder). Netlify and Vercel also work with no configuration.

## What's inside

```
index.html              all page content and sections
assets/css/styles.css   design tokens, layout, light and night themes, responsive rules
assets/js/main.js       interactions, scroll choreography, smooth scrolling
assets/vendor/          GSAP 3.12.5, ScrollTrigger and Lenis 1.1.13 (bundled, no CDN needed)
assets/fonts/           Archivo (variable width), Geist, Geist Mono (self-hosted, OFL)
```

## Replacing the placeholder images

Every image is a `<figure class="ph ...">` with a `data-ph` attribute describing the intended photo and its aspect ratio, for example:

```html
<figure class="ph ph--dawn stack__img" data-ph="Ari side panel answering a question (16:10)"></figure>
```

To use a real image, put an `<img>` inside the figure and remove the `data-ph` text:

```html
<figure class="ph stack__img"><img src="assets/img/ari-panel.jpg" alt="Ari answering a question with a citation" style="width:100%;height:100%;object-fit:cover"></figure>
```

## Notes

- Light theme by default, with a night theme toggle in the navigation (remembered per visitor).
- All motion is switched off for visitors who set "reduce motion" in their system settings.
- Icons are Phosphor (MIT), inlined as SVG.
- The company, people, press outlets and testimonials are invented for this concept.
