# Christmas Quest: The Lost Star
Four-player co-operative holiday tabletop RPG, using sticker heroes and the physical board as shared state.
## Play
Open index.html from a static HTTPS server. Use **My own phone** on all four phones (agree on one difficulty) or **Share a phone** on a single device. The physical board and spoken turn order are the source of truth in personal-phone mode; there is no online lobby. Each hero must reach Tiamat and land one strike to win together.
- Pick the physical sticker matching your selected hero and die. All digital D20s use equal odds.
- On a turn, roll or shake after enabling device motion; tap is always available. Assistance is optional and agreed by another player.
- Menu: pause/resume, cosmetic Starforge idle clicker, difficulty before a new quest, theme, sensitivity, vibration, larger text, reduced motion, local soundtrack playback.
- Install from browser: Android Chrome Install / Add to Home Screen; iPhone Safari Share → Add to Home Screen. Offline caching begins after first successful online load. Local soundtrack files aren't uploaded and must be reselected after a reload; no music is included.
## Release checks
Code-level tests covered difficulty, fail/mercy, duplicate roll prevention, morph, pause/resume, idle rate, each character's local scores, co-op victory, manifest files. Chrome browser checks at 375px/414px previews covered layout, class/die choice, Heroic check, roll, pause, forge taps, alternate color, resume. Physical iOS/Android device motion and install remain to be tested.
