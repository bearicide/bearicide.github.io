# AfterSignal and BEARWAREZ Rhythm Builder

- [Play AfterSignal](https://bearicide.github.io/aftersignal/)
- [Open BEARWAREZ Rhythm Builder](https://bearicide.github.io/aftersignal/builder.html)
- [Download the source template](https://bearicide.github.io/aftersignal/BEARWAREZ-Rhythm-Template.zip)

AfterSignal is an original four-lane rhythm station with two demo tracks. Press **A**, **S**, **D**, and **F**, or tap the matching lane when a note crosses the line. Choose Standard, Hard, or Listen Only. Best scores save in this browser.

## Build a project

1. Start with the AfterSignal demo, choose **New blank project**, or import an existing project.
2. Set the title, description, accent, fonts, and cover. The font preview updates as you pick faces for titles, body text, and controls. Add audio files or import permitted media from a readable site. Each recording gets an onset-based draft chart for both difficulties.
3. Rename, reorder, or remove tracks and edit their three section names. Play the preview.
4. **Save project JSON** to resume editing later. **Export HTML** to publish or distribute an offline game. The exported HTML can also be reimported into the Builder.

On sites that allow browser reads, the URL importer can find the title, description, social preview image, and direct audio links. If the browser blocks access, paste page HTML or upload the HTML and media files you have permission to use. The Builder extracts supported content and does not execute the imported page or migrate its game logic.

Audio must be 3 seconds to 3 minutes, up to 20 MB per file. Projects support up to 12 tracks, subject to the combined embedded-audio limit of 50 MiB. Audio and cover files are embedded in exports. Project processing happens in the browser. URL imports contact the selected source.

## Use the framework

Extract the ZIP into a folder. Serve it with any static server and open `index.html` or `builder.html`. For example, run `python -m http.server 8000` from the folder and open `http://localhost:8000/`. Deploy the same files together over HTTPS to enable the hosted PWA. The playable HTML export is a single file and opens directly in a browser.

- `common.js` validates the project format and generates charts.
- `game.js` plays a validated project, with timing tied to the audio clock.
- `builder.js` assembles, previews, and exports projects.
- `rhythm-project.example.json` is an importable example of the version-1 format.

The project object uses `format: "bearwarez-rhythm"`, `version: 1`, title, description, a six-digit hex accent, an optional embedded cover, and a tracks array. Each custom track has an id, title, duration in seconds, an embedded audio data URL, three section names, and `standard` and `hard` arrays. Each chart event is `[secondsFromStart, laneIndex]`, with lane indexes 0–3 mapping to A, S, D, F. The two built-in tracks use a `demo` value of 0 or 1 in place of embedded audio and chart arrays.

The optional `typography` object takes `heading`, `body`, and `controls` values from `system`, `oxanium`, `lexend`, `bangers`, `gloock`, `instrument`, or `mono`. Older projects use Station Sans by default. Exported HTML embeds the selected fonts and their licenses.
