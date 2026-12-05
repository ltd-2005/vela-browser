# Vela Browser

[Visit the Vela website on GitHub Pages](https://ltd2005the1st-source.github.io/vela-browser/)

Vela is a fictional browser from Fieldglass Labs. Its landing page introduces Ari, a built-in assistant designed to read a page, compare information across tabs, and help you act on what you find. Scroll through the product demos to explore Ari, Spaces, and Reader, or use the theme toggle to see Vela at night.

## Run locally

From the repository root, start a static server and open [localhost on port 8000](http://localhost:8000/).

```sh
python3 -m http.server 8000
```

You can also open `index.html` directly. The site bundles its fonts and animation libraries and requires no build step.

## Edit the site

| File or folder | Contents |
| --- | --- |
| `index.html` | Page copy, product demos, and section markup |
| `assets/css/styles.css` | Layout, typography, responsive styles, and themes |
| `assets/js/main.js` | Interactive controls and scroll animations |
| `assets/vendor/` | GSAP, ScrollTrigger, and Lenis |
| `assets/fonts/` | Self-hosted Archivo, Geist, and Geist Mono |
| `IMAGE-PROMPTS.md` | Notes on the vector concept screens in assets/img |

## Publish with GitHub Pages

Open [the repository’s Pages settings](https://github.com/ltd2005the1st-source/vela-browser/settings/pages), choose **Deploy from a branch**, select **main** and **/ (root)**, and save. Once enabled, GitHub Pages publishes updates pushed to `main`.
