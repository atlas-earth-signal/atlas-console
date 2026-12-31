# ATLAS Console

[日本語](README.md) | [English](README.en.md)

A web console for disaster and infrastructure information. It provides a
monitoring dashboard, maps, an always-on display, and an
earthquake-live-style broadcast screen (list on the left, weather-chart
overlay map, banner at the bottom). When fetching stalls for over
90 seconds, the broadcast bar and map clock show how long ago the last
successful fetch was, so the age of the displayed data is visible.

## Usage

The API endpoint defaults to `/api` on the same origin. To use a
different origin, set the API base URL in the connection settings in the
UI (stored in localStorage). During development, Vite proxies requests
to `http://127.0.0.1:8787`.

## Broadcast screen (`#/broadcast`) URL parameters

Specify parameters like `#/broadcast?voice=0&weather=1`, for example in
an OBS browser source. A normal query before the `?`
(`/?weather=1#/broadcast`) is also read, but when both are present the
hash side wins. Changing hash parameters while the page is open applies
immediately (including voice/sound/layer/demo).

| Parameter | Value | Default | Meaning |
| --- | --- | --- | --- |
| `voice` | `0` = OFF, anything else ON | ON for broadcast screen / OFF for always-on display | Speech readout (subtitles follow) |
| `sound` | `0` = OFF, anything else ON | ON for broadcast screen / OFF for always-on display | Alert sounds and time signals |
| `rotate` | `0` = OFF, anything else ON | ON | Information panel rotation (the always-on display also rotates the map between nationwide and focus). The broadcast screen (live) fixes the map extent to the event being shown and does not jump to other regions during rotation |
| `note` | string | none | A short message shown at the top of the screen (long text is truncated) |
| `url` | string | none | A string such as a stream URL shown at the bottom right (not a link) |
| `demo` | kind name / `standby` / `break` / `ending` | none | Test display for all 34 kinds (e.g. `demo=eew`). `standby` etc. are standby / break / ending screens. Opens with the map layer matching the kind, and plays the alert sound and readout once as configured. Selections made in the settings panel are saved and persist across reloads (see below) |
| `layer` | `quake` `outage` `alert` `rain` `typhoon` `tsunami` `volcano` `river` `evacuation` `transport` `heat` `world` | `quake` (the layer matching the kind when `demo` is set) | Map layer. Invalid values are ignored |
| `layout` | `live` `standard` `map` `info` `chat` `vertical` | `live` for broadcast screen / `standard` for always-on display | Screen layout. Invalid values behave like `standard` |
| `weather` | `1` = always overlay, `0` = never | Only on the standby screen and weather-related focus displays | Overlay of the live weather chart. Even with `1`, the map extent, intensity distribution, and hypocenter display stay with the event being shown (background overlay only). Not shown during EEW display or on the rain-cloud layer |
| `rate` | number | `1` | Speech rate. Invalid or non-positive values mean normal speed; clamped to 0.1–10 |
| `guide` | `0` = OFF, anything else ON | ON | Guide text and audio status chips (alert sound / readout ON/OFF and unlock state). In the live layout the guide text itself is not shown; this toggles the chips |

The same items can be set from the gear button at the top right of the
screen (it auto-hides when the mouse stops; the S key also toggles it).
Settings are saved to localStorage and kept across reloads. Priority is
**URL parameters > saved settings > defaults**, and items currently set
via URL show as "set by URL" in the settings panel and cannot be
changed there. Manual toggles and the L key (map layer switching) also
update the saved settings.

The test display (`demo`) is also persisted as a saved setting. A kind
selected in the settings panel (including standby / break / ending
screens) reopens as the same test display after reload. To end it,
choose "None (live data)" in the settings panel or use the "Clear test
display" button. Both delete the saved `demo` itself, so live data
stays after reload (the map layer also returns to intensity
distribution when cleared; if `layer` is set via URL, that layer is
kept). "Reset saved settings" also deletes the saved `demo`.

`?demo=` in the URL takes priority over saved settings but does not
rewrite them (while set via URL it cannot be changed or cleared in the
settings panel either). So removing `demo` from the URL (from both the
hash side and the normal query side) does not clear it; the saved test
display returns. To show live data temporarily while keeping the saved
setting, specify `?demo=` (empty string). An invalid kind name does not
become a test display and live data is shown, but the saved setting is
not overwritten meanwhile either.

EEW details (forecast intensity distribution, alert target areas,
hypocenter, magnitude) only arrive in the authenticated DTO. If an
admin token is set in the same tab, the broadcast screen and always-on
display fetch with that token too. Unauthenticated (e.g. an OBS browser
source alone), the display is a summary and forecast intensity etc.
show as "no details" without breaking. If the server publishes EEW as
`full`, details show even unauthenticated.

## Development

```sh
npm ci
npm run dev
npm run verify
```

Build output goes to `dist/`. Node.js 22 or later is required.

Dependency updates and rollback: see [docs/dependencies.md](docs/dependencies.en.md).

## License

MIT License (see `LICENSE`).
