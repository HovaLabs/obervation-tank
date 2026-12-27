# Observation Tank

Watch your endpoints swim as fish. While the app is open, it checks each endpoint every 60 seconds. A fish floats to the surface when its check fails and starts swimming again when it recovers.

## Getting started

```bash
npm install
npm run dev
```

Open **Settings** and choose **Add endpoint** or **Import CSV**. The [CSV template](public/TEMPLATE_ENDPOINT_IMPORT.csv) shows the supported columns. Endpoints and preferences stay in this browser. Optional credentials are stored in local storage without encryption.

Choose **Fish type** when adding or editing an endpoint. **Random** is the default and keeps the same fish across reloads. Selecting Random again restores that endpoint’s original automatic assignment.

## Tank

- Click or tap a fish to see its URL and watch it shimmy away. Click again to hide the URL. Turn on **Names** to keep endpoint names beside the fish. An unnamed fish shows its URL.
- A [pufferfish](docs/pufferfish.webp) puffs up instead, then slowly deflates over 60 seconds. Tap it again to puff it back up. Switching modes keeps the timer running.
- Select the red failure count to open **Settings** with **Failing** selected. The count disappears when all endpoints recover.
- Drag to orbit, right-drag to pan, and scroll to zoom. Each mode remembers its camera view while the tank stays open.
- Choose **[Full screen](docs/full-screen.webp)** to fill the display with the underwater view. Scroll or pinch to zoom in, then drag to pan. All buttons are hidden, and names stay on if you turned them on. Press **Esc**, or double-click or double-tap the water, to restore your previous view.

The tank starts in **Classic** with low-poly fish and coral. Switch to **Super Realistic** for a detailed glass reef. Both modes and the Settings previews support the same ten species. Choose from clownfish, blue tang, yellow tang, butterflyfish, royal gramma, pufferfish, angelfish, lionfish, parrotfish, and firefish.

![Super Realistic tank with endpoint names](docs/super-realistic.webp)

![Classic tank with low-poly fish and coral](docs/classic.webp)

## Settings

Use the section links to jump down the page. **Back to tank** stays at the top.

- **Endpoints** shows live counts, search, and fish previews. Choose **Ping** to retry a check or **Edit** to change the URL, name, fish type, or color. If a fish recovers mid-edit, its row stays visible until you save or cancel. **Delete all endpoints** always applies to the entire list, even when filtered.
- **Tank display** shares the mode and name preferences with the tank. In Classic, the color picker tints the clownfish and changes the fin accents on the other species. In Super Realistic, it changes the accents on all ten species.
- **Appearance** expands to show the light and dark theme palettes, logo, and fonts. Choose a color swatch to customize it or its hex code to copy it.
- **About** explains the checks and fish behavior.

![Settings with endpoint health, previews, and tank display controls](public/screenshots/config.png)

## Acknowledgments

Classic uses [Clown Fish Low Poly Animated](https://sketchfab.com/3d-models/clown-fish-low-poly-animated-af7ba2aa41d2413098a59b21cfda79c2) by Denys Almaral under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The nine additional species adapt its geometry and markings and reuse its animation.
