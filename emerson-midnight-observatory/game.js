"use strict";
const byId = id => document.getElementById(id);
const keys = ["a", "s", "d", "f"];
const symbols = ["✦", "☾", "✧", "◉"];
const colors = ["#bd9cff", "#aef6d5", "#f5d998", "#a1caff"];
const beat = 60 / 108;
const firstNote = 3 * beat;
let travel = 1.55, hitWindow = .19, perfectWindow = .085;
const songEnd = 29 * beat;
const recordingChart = [
  [1.64,0],[2.20,1],[2.77,2],[3.32,0],[3.87,3],[4.41,1],[4.96,2],[5.51,0],
  [6.05,1],[6.60,3],[7.15,2],[7.69,0],[8.24,1],[8.79,3],[9.34,2],[9.88,0],
  [10.43,1],[10.98,2],[11.52,3],[12.00,0],[12.61,2],[13.17,1],[13.71,3],
  [14.25,2],[14.80,0],[15.34,1],[15.89,3],[16.44,2],[16.98,0],[17.53,1],
  [18.08,2],[18.62,3],[19.17,0],[19.46,1],[20.16,2],[20.79,3],[21.34,0],
  [21.89,1],[22.44,2],[22.99,3],[23.54,1],[24.09,0],[24.63,2],[25.18,3]
];
const melody = [
  [0,55,.5,0],[.5,55,.5,1],[1,57,1,2],[2,55,1,1],[3,60,1,3],[4,59,1.55,2],
  [6,55,.5,0],[6.5,55,.5,1],[7,57,1,2],[8,55,1,0],[9,62,1,3],[10,60,1.55,2],
  [12,55,.5,1],[12.5,55,.5,0],[13,67,1,3],[14,64,1,2],[15,60,1,0],[16,59,1,1],[17,57,.85,2],
  [18,65,.5,3],[18.5,65,.5,2],[19,64,1,1],[20,60,1,0],[21,62,1,2],[22,60,2.7,3]
];
const chords = [[48,55,60,64],[43,55,59,62],[45,52,57,60],[41,53,57,60],
  [48,55,60,64],[43,55,59,62],[41,53,57,60],[43,55,59,62],[48,55,60,64]];
const hardAccents = [
  [1.5,0],[2.5,3],[3.5,1],[4.5,3],[5,0],[5.5,2],
  [7.5,1],[8.5,2],[9.5,0],[10.5,3],[11,0],[11.5,2],
  [13.5,1],[14.5,3],[15.5,2],[16.5,3],[17.5,0],
  [19.5,3],[20.5,1],[21.5,0],[22,1],[22.75,2]
];
const lanes = [];
const pads = [];
const strikeZones = [];
let context, output, mix, startAt, installPrompt;
let playing = false, starting = false, listening = false, muted = false;
let score = 0, streak = 0, best = 0, hits = 0, notes = [];
let feedbackUntil = 0;
let stageHeight = 0;
const stage = byId("stage");
const feedback = byId("feedback");
const recording = byId("birthday-recording");
let usingRecording = false, usingMediaElement = false, recordingBuffer, recordingSource, runEnd = songEnd;
const canFetchRecording = Boolean(recording.src && (location.protocol !== "file:" || recording.src.startsWith("data:")));
function prepareRecording() {
  if (!recordingBuffer) {
    recordingBuffer = (async () => {
      const src = recording.src;
      let bytes;
      if (src.startsWith("data:audio/")) {
        bytes = Uint8Array.from(atob(src.slice(src.indexOf(",") + 1)), char => char.charCodeAt(0)).buffer;
      } else {
        const response = await fetch(src);
        if (!response.ok) throw new Error("Recording could not load");
        bytes = await response.arrayBuffer();
      }
      const decoder = context || new window.OfflineAudioContext(1, 1, 44100);
      return decoder.decodeAudioData(bytes);
    })().catch(error => { recordingBuffer = null; throw error; });
  }
  return recordingBuffer;
}
if (canFetchRecording) window.addEventListener("load", () => prepareRecording().catch(() => {}), {once:true});
const fonts = ["UnifrakturMaguntia","Cormorant Garamond","Instrument Serif","Gloock","Bangers",
  "Black Han Sans","Black Ops One","Oxanium","Space Mono","Lexend"];
const fontDefaults = {title:"UnifrakturMaguntia", subtitle:"Gloock", button:"Bangers"};
let selectedFonts = {...fontDefaults};
const saveKey = "emerson-observatory-v1";
const birthdayCodes = new Map([
  ["4da745d06af0da6705d89e7449be3ad0f39e07455f98e968b8d5eda3a0f97470", 1],
  ["044772dd8a8b45a60b1c99d25fc2520a0c7102055c1352b39c1f1a11a8a4d363", 2]
]);
const preferences = {sound:true, portrait:true, confetti:true, keys:true, feedback:true, snow:true};
let look = validateLook(null), characterName = "";
let introDone = false, birthdayAccess = 0, birthdayRun = false, frameId;
let selectedSong = songLevels[0], songResult = {}, activeRound = null;
let loadedRound = null;
function loadRound(track) {
  if (loadedRound?.id !== track.id) {
    const request = {id:track.id};
    request.audio = fetch(track.url)
      .then(response => {
        if (!response.ok) throw new Error("Track could not load");
        return response.arrayBuffer();
      })
      .then(bytes => context.decodeAudioData(bytes))
      .catch(error => {
        if (loadedRound === request) loadedRound = null;
        throw error;
      });
    loadedRound = request;
  }
  return loadedRound.audio;
}
function bestRound(track, difficulty) {
  return songResult[track.id]?.[difficulty];
}
function hardUnlocked(track) {
  return birthdayAccess === 2 || (bestRound(track, "standard")?.accuracy ?? 0) >= .7;
}
function updateSongPicker() {
  byId("song-picker").value = selectedSong.id;
  byId("song-picker").style.setProperty("--song-color", selectedSong.hue);
  byId("song-details").textContent = [selectedSong.brief,
    Math.round(selectedSong.duration) + " sec · " + selectedSong.standard.length + " Standard / " +
    selectedSong.hard.length + " Hard notes"].filter(Boolean).join(" · ");
  const standardBest = bestRound(selectedSong, "standard");
  const hardBest = bestRound(selectedSong, "hard");
  const cleared = songLevels.filter(track => (bestRound(track, "standard")?.accuracy ?? 0) >= .7).length;
  byId("menu-access").textContent = cleared + "/" + songLevels.length + " Standard rounds cleared. " +
    (hardUnlocked(selectedSong) ? "Hard Mode is open for this song." : "Hit 70% of the Standard chart to open Hard Mode.");
  byId("menu-hard").setAttribute("data-unlocked", hardUnlocked(selectedSong));
  byId("song-record").textContent = [
    standardBest && "Standard best: " + Math.round(100 * standardBest.accuracy) + "% · " + standardBest.points.toLocaleString() + " pts",
    hardBest && "Hard best: " + Math.round(100 * hardBest.accuracy) + "% · " + hardBest.points.toLocaleString() + " pts"
  ].filter(Boolean).join("  |  ");
}
function selectSong(track) {
  selectedSong = track;
  byId("last-run").hidden = true;
  byId("menu-next").hidden = true;
  updateSongPicker();
  saveProgress();
}
try {
  const saved = JSON.parse(window.localStorage.getItem(saveKey));
  introDone = saved?.introDone === true;
  selectedSong = songLevels.find(track => track.id === saved?.songId) || songLevels[0];
  for (const track of songLevels) {
    for (const difficulty of ["standard", "hard"]) {
      const result = saved?.songResult?.[track.id]?.[difficulty];
      if (Number.isFinite(result?.accuracy) && result.accuracy >= 0 && result.accuracy <= 1 &&
          Number.isFinite(result.points) && result.points >= 0) {
        (songResult[track.id] ||= {})[difficulty] = result;
      }
    }
  }
  if (saved?.birthdayAccess === 1 || saved?.birthdayAccess === 2) birthdayAccess = saved.birthdayAccess;
  for (const role of Object.keys(fontDefaults)) {
    if (fonts.includes(saved?.selectedFonts?.[role])) selectedFonts[role] = saved.selectedFonts[role];
  }
  const previous = Number.isInteger(saved?.character) && lookDefaults[saved.character] ? saved.character : 0;
  look = saved?.look ? validateLook(saved.look) : validateLook(saved?.looks?.[previous], previous);
  if (typeof saved?.characterName === "string") characterName = saved.characterName.slice(0, 24);
  for (const key of Object.keys(preferences)) {
    if (typeof saved?.preferences?.[key] === "boolean") preferences[key] = saved.preferences[key];
  }
} catch { /* Storage can be unavailable in a local preview. */ }
muted = !preferences.sound;
function saveProgress() {
  try { window.localStorage.setItem(saveKey, JSON.stringify({introDone, birthdayAccess, preferences, look, characterName, selectedFonts, songId:selectedSong.id, songResult})); }
  catch { /* The current session still works. */ }
}
let currentScreen = "cover";
function showScreen(screen, focusId) {
  if (starting && screen !== currentScreen) return;
  const changed = currentScreen !== screen;
  currentScreen = screen;
  for (const id of ["cover","game","finale","menu","help","wardrobe","options","redeem","fonts"]) byId(id).hidden = id !== screen;
  byId("footer-nav").hidden = ["game","help","redeem","fonts"].includes(screen);
  byId("footer-menu").hidden = screen === "menu";
  updateMenuSnow();
  if (changed) window.scrollTo?.(0, 0);
  if (focusId) byId(focusId).focus({preventScroll:true});
}
if (typeof ResizeObserver === "function") {
  new ResizeObserver(([entry]) => { stageHeight = entry.contentRect.height; }).observe(stage);
}

keys.forEach((key, index) => {
  const lane = document.createElement("div");
  lane.className = "lane";
  lane.style.setProperty("--color", colors[index]);
  const zone = document.createElement("div");
  zone.className = "strike-zone";
  zone.addEventListener("pointerdown", event => {
    if (event.button === 0) strike(index);
  });
  lane.append(zone);
  strikeZones.push(zone);
  byId("lanes").append(lane);
  lanes.push(lane);
  const pad = document.createElement("button");
  pad.type = "button";
  pad.style.setProperty("--color", colors[index]);
  pad.innerHTML = "<kbd>" + key.toUpperCase() + '</kbd><span class="pad-symbol" aria-hidden="true">' +
    symbols[index] + "</span>";
  pad.setAttribute("aria-label", "Lane " + (index + 1) + ", " + key.toUpperCase());
  pad.setAttribute("aria-keyshortcuts", key.toUpperCase());
  pad.addEventListener("pointerdown", event => {
    if (event.button !== 0) return;
    strike(index);
  });
  pad.addEventListener("click", event => { if (event.detail === 0) strike(index); });
  byId("pads").append(pad);
  pads.push(pad);
});
document.addEventListener("keydown", event => {
  if (!playing || listening || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
  const lane = keys.indexOf(event.key.toLowerCase());
  if (lane < 0) return;
  event.preventDefault();
  strike(lane);
});

function makeAudio() {
  context = new (window.AudioContext || window.webkitAudioContext)();
  output = context.createGain();
  output.gain.value = muted ? 0 : .72;
  const compressor = context.createDynamicsCompressor();
  output.connect(compressor).connect(context.destination);
}
function tone(midi, at, length, level, type, detune = 0, destination = mix) {
  const voice = context.createOscillator();
  const envelope = context.createGain();
  voice.type = type;
  voice.frequency.value = 440 * 2 ** ((midi - 69) / 12);
  voice.detune.value = detune;
  envelope.gain.setValueAtTime(.0001, at);
  envelope.gain.exponentialRampToValueAtTime(level, at + .012);
  envelope.gain.exponentialRampToValueAtTime(level * .33, at + length * .55);
  envelope.gain.exponentialRampToValueAtTime(.0001, at + length + .07);
  voice.connect(envelope).connect(destination);
  voice.start(at);
  voice.stop(at + length + .08);
}
function arrange(trackMelody, accents) {
  const delay = context.createDelay();
  const wet = context.createGain();
  delay.delayTime.value = beat * .75;
  wet.gain.value = .21;
  delay.connect(wet).connect(mix);
  trackMelody.forEach(([step, pitch, length]) => {
    const time = startAt + firstNote + step * beat;
    tone(pitch, time, length * beat, .15, "triangle");
    tone(pitch + 12, time, length * beat * .58, .038, "sine", 3);
    tone(pitch, time, length * beat * .72, .081, "triangle", -5, delay);
  });
  if (accents.length) {
    const accentPitches = [92, 96, 97, 93];
    accents.forEach(([step, lane]) => {
      tone(accentPitches[lane], startAt + firstNote + step * beat, .07, .033, "triangle");
    });
  }
  chords.forEach(([root, ...upper], bar) => {
    const time = startAt + (bar * 3 + 1) * beat;
    tone(root - 12, time, beat * 2.5, .14, "sine");
    upper.forEach((pitch, index) => {
      tone(pitch, time + index * beat * .5, beat * 2, .029, "triangle", index * 3);
    });
    for (let step = 0; step < 3; step++) {
      const at = time + step * beat;
      if (step === 0 || step === 2) {
        const kick = context.createOscillator();
        const gain = context.createGain();
        kick.frequency.setValueAtTime(118, at);
        kick.frequency.exponentialRampToValueAtTime(43, at + .12);
        gain.gain.setValueAtTime(.2, at);
        gain.gain.exponentialRampToValueAtTime(.0001, at + .24);
        kick.connect(gain).connect(mix);
        kick.start(at);
        kick.stop(at + .25);
      }
      tone(94 + step, at + beat * .46, .085, .027, "triangle");
      if (step === 1) tone(79, at, .09, .048, "triangle");
    }
  });
}

async function start(isListening, isBirthday = !introDone, hard = false, arcade = false) {
  if (playing || starting) return;
  if (arcade && hard && !hardUnlocked(selectedSong)) {
    byId("menu-access").textContent = "Hit 70% in Standard on this song, or enter the bonus code, to open Hard Mode.";
    return;
  }
  if (!arcade && birthdayAccess < (hard ? 2 : 1)) {
    openRedeem(hard ? 2 : 1, hard ? (currentScreen === "menu" ? "menu-hard" : "cover-hard") : currentScreen === "menu" ?
      (isListening ? "menu-listen" : "menu-play") : (isListening ? "listen" : "start"));
    return;
  }
  starting = true;
  birthdayRun = isBirthday;
  activeRound = arcade ? {track:selectedSong, hard} : null;
  const trackMelody = melody;
  const accents = !arcade && hard ? hardAccents : [];
  if (arcade) {
    for (const id of ["menu-play","menu-hard","menu-listen","menu-next","song-picker"]) byId(id).disabled = true;
    byId("menu-access").textContent = "Loading " + activeRound.track.title + "…";
  }
  const useBirthdayRecording = !arcade && !hard;
  const trackTitle = arcade ? activeRound.track.title : "Happy Birthday";
  runEnd = songEnd;
  usingRecording = false;
  usingMediaElement = false;
  let recordingFailed = false;
  let resumeTimer;
  if (useBirthdayRecording && !canFetchRecording && typeof recording.play === "function") {
    try {
      recording.currentTime = 0;
      recording.muted = muted;
      await Promise.race([recording.play(), new Promise((_, reject) => {
        resumeTimer = setTimeout(() => reject(new Error("Recording startup timed out")), 2500);
      })]);
      usingRecording = true;
      usingMediaElement = true;
      runEnd = Number.isFinite(recording.duration) ? recording.duration : 25.96;
    } catch {
      recording.pause();
      recordingFailed = true;
    } finally {
      clearTimeout(resumeTimer);
    }
  }
  try {
    if (!usingRecording) {
      if (!context) makeAudio();
      await Promise.race([
        context.resume(),
        new Promise((_, reject) => {
          resumeTimer = setTimeout(() => reject(new Error("Audio startup timed out")), 1200);
        })
      ]);
      clearTimeout(resumeTimer);
      if (context.state !== "running") throw new Error("Audio unavailable");
      mix = context.createGain();
      mix.connect(output);
      if (activeRound || (useBirthdayRecording && canFetchRecording)) {
        try {
          const buffer = await Promise.race([
            activeRound ? loadRound(activeRound.track) : prepareRecording(),
            new Promise((_, reject) => {
              resumeTimer = setTimeout(() => reject(new Error("Recording startup timed out")), 9000);
            })
          ]);
          recordingSource = context.createBufferSource();
          recordingSource.buffer = buffer;
          recordingSource.connect(mix);
          startAt = context.currentTime + .08;
          recordingSource.start(startAt);
          usingRecording = true;
          runEnd = buffer.duration;
        } catch {
          recordingSource = null;
          recordingFailed = true;
        }
      }
      if (!usingRecording && !activeRound) {
        startAt = context.currentTime + .08;
        arrange(trackMelody, accents);
      }
    }
  } catch {
    if (mix) mix.disconnect();
    mix = null;
    startAt = performance.now() / 1000;
    muted = true;
    refreshMute();
  } finally {
    clearTimeout(resumeTimer);
    starting = false;
    if (arcade) for (const id of ["menu-play","menu-hard","menu-listen","menu-next","song-picker"]) byId(id).disabled = false;
  }
  if (arcade && !usingRecording) {
    if (mix) mix.disconnect();
    mix = null;
    activeRound = null;
    byId("menu-access").textContent = "This song didn’t load. Check your connection, then try it again.";
    return;
  }
  listening = isListening;
  byId("game").toggleAttribute("data-listening", listening);
  byId("score-display").hidden = listening;
  byId("pads").hidden = listening;
  travel = hard ? 1.12 : 1.55;
  hitWindow = hard ? .105 : .19;
  perfectWindow = hard ? .05 : .085;
  score = streak = best = hits = feedbackUntil = 0;
  const chart = activeRound ? activeRound.track[hard ? "hard" : "standard"] :
    usingRecording ? recordingChart : trackMelody.map(([step, , , lane]) => [firstNote + step * beat, lane]);
  notes = chart.map(([time, lane]) => ({time, lane, done:false, element:null}));
  if (hard) {
    for (const [step, lane] of accents) {
      notes.push({time:firstNote + step * beat, lane, done:false, element:null});
    }
    notes.sort((a,b) => a.time - b.time);
  }
  byId("track-name").textContent = hard ? trackTitle + " · Hard Mode" : "Now playing · " + trackTitle;
  byId("skip").textContent = birthdayRun ? "See surprise" : listening ? "Stop listening" : "End run";
  byId("game").style.setProperty("--song-color", activeRound?.track.hue || "#aef6d5");
  byId("arcade-section").hidden = !activeRound;
  if (activeRound) {
    activeRound.section = 0;
    byId("arcade-section").textContent = activeRound.track.sections[0];
  }
  byId("run-character").hidden = !preferences.portrait;
  showScreen("game", "skip");
  stageHeight = stage.clientHeight;
  byId("hint").textContent = listening ? "Listening to " + trackTitle + "." :
    "When a note reaches the white line, tap anywhere in its lane or press the key below it.";
  if (recordingFailed && mix) byId("hint").textContent = "The recording couldn’t load. Playing the arcade version.";
  if (!mix && !usingRecording) byId("hint").textContent = listening ? "Audio unavailable. Continue to the end at any time." :
    "Audio unavailable. You can still play using the white timing line.";
  showReaction(listening ? trackTitle : "Get ready", listening ? (mix || usingRecording ? "music" : "sleep") : "skull");
  refreshScore();
  playing = true;
  frameId = requestAnimationFrame(frame);
}
function elapsed() {
  if (usingMediaElement) {
    const time = recording.currentTime;
    if ((recording.paused && !recording.ended) || recording.error) {
      usingMediaElement = false;
      startAt = performance.now() / 1000 - time;
      byId("hint").textContent = "Audio was interrupted. The track can continue silently.";
    }
    return time;
  }
  const wallTime = performance.now() / 1000;
  if (!mix) return wallTime - startAt;
  const songTime = context.currentTime - startAt;
  if (context.state !== "running") {
    mix.disconnect();
    mix = null;
    startAt = wallTime - songTime;
    byId("hint").textContent = "Audio was interrupted. The track can continue silently.";
  }
  return songTime;
}
function refreshScore() {
  byId("score").textContent = score.toLocaleString();
  byId("streak").textContent = streak;
}
function showReaction(label, art) {
  feedback.textContent = label;
  feedback.setAttribute("data-reaction", art);
}
function strike(lane) {
  if (!playing || listening) return;
  pads[lane].classList.add("active");
  strikeZones[lane].classList.add("active");
  clearTimeout(pads[lane].flash);
  pads[lane].flash = setTimeout(() => {
    pads[lane].classList.remove("active");
    strikeZones[lane].classList.remove("active");
  }, 95);
  const now = elapsed();
  expireMisses(now);
  const note = notes.find(item => !item.done && item.lane === lane && Math.abs(item.time - now) <= hitWindow);
  if (!note) return;
  note.done = true;
  note.element?.remove();
  const perfect = Math.abs(note.time - now) <= perfectWindow;
  streak++;
  hits++;
  best = Math.max(best, streak);
  score += (perfect ? 100 : 60) + Math.min(10, streak - 1) * 5;
  refreshScore();
  if (preferences.feedback) showReaction(perfect ? "Perfect" : "Good", perfect ? "star" : "skull");
  feedbackUntil = now + .42;
}
function expireMisses(now) {
  let missed = false;
  for (const note of notes) {
    if (now - note.time <= hitWindow) break;
    if (note.done) continue;
    note.done = true;
    note.element?.remove();
    missed = true;
  }
  if (missed && streak) {
    streak = 0;
    refreshScore();
  }
  if (missed && preferences.feedback) {
    showReaction("Miss", "ghost");
    feedbackUntil = now + .42;
  }
}
function frame() {
  if (!playing) return;
  const now = elapsed();
  if (now >= runEnd || (usingMediaElement && recording.ended)) { finish(false); return; }
  byId("progress").value = Math.max(0, now / runEnd);
  if (activeRound) {
    const section = Math.max(0, Math.min(2, Math.floor(3 * now / runEnd)));
    if (section !== activeRound.section) {
      activeRound.section = section;
      byId("arcade-section").textContent = activeRound.track.sections[section];
    }
  }
  if (!listening) {
    expireMisses(now);
    if (feedback.textContent && now > firstNote - .45 && now > feedbackUntil) feedback.textContent = "";
    for (const note of notes) {
      if (note.done) continue;
      const remaining = note.time - now;
      if (remaining > travel) break;
      if (!note.element) {
        note.element = document.createElement("div");
        note.element.className = "note";
        note.element.textContent = symbols[note.lane];
        lanes[note.lane].append(note.element);
      }
      const y = stageHeight * (.78 - remaining / travel * .86) - 11;
      note.element.style.transform = "translateY(" + y + "px)";
    }
  }
  frameId = requestAnimationFrame(frame);
}
function finish(skipped) {
  if (!playing) return;
  playing = false;
  if (usingMediaElement) {
    usingMediaElement = false;
    recording.pause();
  }
  if (recordingSource) {
    recordingSource.stop(context.currentTime + .16);
    recordingSource = null;
  }
  usingRecording = false;
  if (typeof cancelAnimationFrame === "function") cancelAnimationFrame(frameId);
  if (mix) {
    const endingMix = mix;
    endingMix.gain.setTargetAtTime(0, context.currentTime, .07);
    setTimeout(() => endingMix.disconnect(), 350);
    mix = null;
  }
  notes.forEach(note => note.element?.remove());
  const summary = listening || skipped ? "" :
    score.toLocaleString() + " points · " + hits + "/" + notes.length + " notes · Best streak " + best;
  if (!birthdayRun) {
    const completedRound = activeRound;
    activeRound = null;
    let result = summary;
    if (completedRound && summary) {
      const {track, hard} = completedRound;
      const accuracy = hits / notes.length;
      const difficulty = hard ? "hard" : "standard";
      const previous = bestRound(track, difficulty);
      const hadHard = hardUnlocked(track);
      (songResult[track.id] ||= {})[difficulty] = {
        accuracy:Math.max(previous?.accuracy ?? 0, accuracy),
        points:Math.max(previous?.points ?? 0, score)
      };
      saveProgress();
      result = track.title + " · " + Math.round(accuracy * 100) + "% · " + summary;
      if (!hadHard && hardUnlocked(track)) result += " · Hard Mode unlocked!";
    }
    if (completedRound) updateSongPicker();
    byId("last-run").textContent = result;
    byId("last-run").hidden = !result;
    byId("menu-next").hidden = !completedRound || !result;
    showScreen("menu", "menu-title");
    return;
  }
  showFinale(summary);
}
function showFinale(summary = "") {
  if (!introDone) {
    introDone = true;
    saveProgress();
  }
  showScreen("finale", "final-title");
  byId("results").textContent = summary;
  const confetti = byId("confetti");
  confetti.replaceChildren();
  if (!preferences.confetti || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
  for (let i = 0; i < 35; i++) {
    const piece = document.createElement("i");
    piece.textContent = symbols[i % 4];
    piece.style.left = Math.random() * 100 + "%";
    piece.style.setProperty("--drift", (Math.random() - .5) * 160 + "px");
    piece.style.setProperty("--delay", Math.random() * .65 + "s");
    piece.style.setProperty("--tint", colors[i % 4]);
    confetti.append(piece);
  }
}
function refreshMute() {
  byId("mute").textContent = muted ? "Sound off" : "Sound on";
  byId("mute").setAttribute("data-icon", muted ? "moon" : "listen");
  byId("mute").setAttribute("aria-pressed", muted);
  recording.muted = muted;
  if (output) output.gain.setTargetAtTime(muted ? 0 : .72, context.currentTime, .035);
}
function updateMenuSnow() {
  byId("menu-snow").hidden = !preferences.snow || currentScreen === "game";
}
function applyPreferences() {
  updateMenuSnow();
  muted = !preferences.sound;
  refreshMute();
  byId("pads").classList[preferences.keys ? "remove" : "add"]("hide-key-labels");
}
for (const key of Object.keys(preferences)) {
  const input = byId("option-" + key);
  input.checked = preferences[key];
  input.onchange = () => {
    preferences[key] = input.checked;
    applyPreferences();
    saveProgress();
  };
}
byId("mute").onclick = () => {
  preferences.sound = !preferences.sound;
  byId("option-sound").checked = preferences.sound;
  applyPreferences();
  saveProgress();
};
byId("start").onclick = () => start(false, true);
byId("cover-hard").onclick = () => start(false, true, true);
byId("listen").onclick = () => start(true, true);
byId("cover-arcade").onclick = () => showScreen("menu", "menu-title");
byId("menu-birthday").onclick = () => showScreen("cover", "title");
byId("skip").onclick = () => finish(true);
byId("replay").onclick = () => showScreen("menu", "menu-title");
byId("menu-play").onclick = () => start(false, false, false, true);
byId("menu-listen").onclick = () => start(true, false, false, true);
byId("menu-hard").onclick = () => start(false, false, true, true);
for (const buttonId of ["cover-options", "menu-options"]) {
  byId(buttonId).onclick = () => {
    const screen = currentScreen;
    byId("options-back").onclick = () => showScreen(screen, buttonId);
    showScreen("options", "options-title");
  };
}
for (const track of songLevels) {
  const option = document.createElement("option");
  option.value = track.id;
  option.textContent = track.title;
  byId("song-picker").append(option);
}
byId("song-picker").onchange = () => {
  const track = songLevels.find(item => item.id === byId("song-picker").value);
  if (track) selectSong(track);
};
byId("menu-next").onclick = () => {
  selectSong(songLevels[(songLevels.indexOf(selectedSong) + 1) % songLevels.length]);
  byId("menu-play").focus();
};
for (const buttonId of ["cover-help", "menu-help", "footer-help"]) {
  byId(buttonId).onclick = () => {
    const screen = currentScreen;
    byId("help-back").onclick = () => showScreen(screen, buttonId);
    showScreen("help", "help-title");
  };
}
byId("footer-menu").onclick = () => showScreen("menu", "menu-title");
const redeemInput = byId("redeem-code");
const redeemStatus = byId("redeem-status");
const codeEye = byId("code-eye");
function refreshBirthdayAccess() {
  const message = birthdayAccess === 2 ? "Standard and Hard Mode are unlocked." :
    birthdayAccess === 1 ? "Happy Birthday is unlocked. The bonus code opens Hard Mode." :
    "Enter a birthday code to unlock Happy Birthday.";
  byId("birthday-access").textContent = message;
  byId("cover-hard").setAttribute("data-unlocked", birthdayAccess === 2);
  updateSongPicker();
}
let redeemRequest;
function openRedeem(required = 1, buttonId = currentScreen === "menu" ? "menu-gift" : "cover-gift") {
  const request = {screen:currentScreen, required, buttonId};
  redeemRequest = request;
  redeemInput.value = "";
  redeemInput.setAttribute("aria-invalid", "false");
  codeEye.setAttribute("data-state", "idle");
  byId("redeem-intro").textContent = required === 2 ? "Enter the bonus code to unlock Hard Mode." :
    "Enter either birthday code to unlock its game mode. This form only unlocks gameplay.";
  redeemStatus.textContent = "";
  byId("redeem-submit").disabled = false;
  byId("redeem-back").onclick = () => {
    redeemRequest = null;
    showScreen(request.screen, request.buttonId);
  };
  showScreen("redeem", "redeem-code");
}
byId("redeem-form").onsubmit = async event => {
  event.preventDefault();
  const request = redeemRequest;
  const button = byId("redeem-submit");
  if (!request || button.disabled) return;
  const entered = redeemInput.value.normalize("NFKC").toUpperCase().replace(/[\s\p{Pd}\u2212\u00ad\u200b\u2060]/gu, "");
  if (!/^[A-Z0-9]{14}$/.test(entered)) {
    codeEye.setAttribute("data-state", "rejected");
    redeemInput.setAttribute("aria-invalid", "true");
    redeemStatus.textContent = "That code didn’t match. Try again.";
    redeemInput.focus();
    return;
  }
  button.disabled = true;
  codeEye.setAttribute("data-state", "checking");
  redeemStatus.textContent = "Checking code…";
  let cueReady;
  if (!muted && (window.AudioContext || window.webkitAudioContext)) {
    try {
      if (!context) makeAudio();
      cueReady = context.resume().catch(() => {});
    } catch { /* Code checking does not depend on sound. */ }
  }
  let access;
  try {
    const [digest] = await Promise.all([
      crypto.subtle.digest("SHA-256", new TextEncoder().encode(entered)),
      new Promise(resolve => setTimeout(resolve, 320))
    ]);
    const hex = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
    access = birthdayCodes.get(hex);
  } catch {
    if (redeemRequest !== request) return;
    button.disabled = false;
    codeEye.setAttribute("data-state", "idle");
    redeemStatus.textContent = "Code checking is unavailable in this preview. Open the game in your browser.";
    return;
  }
  if (redeemRequest !== request) return;
  button.disabled = false;
  if (!access) {
    codeEye.setAttribute("data-state", "rejected");
    redeemInput.setAttribute("aria-invalid", "true");
    redeemStatus.textContent = "That code didn’t match. Try again.";
    redeemInput.focus();
    return;
  }
  redeemInput.value = "";
  redeemInput.setAttribute("aria-invalid", "false");
  birthdayAccess = Math.max(birthdayAccess, access);
  codeEye.setAttribute("data-state", "accepted");
  if (cueReady) cueReady.then(() => {
    if (!muted && context?.state === "running") {
      const at = context.currentTime + .02;
      tone(72, at, .13, .04, "sine", 0, output);
      tone(79, at + .08, .19, .04, "sine", 0, output);
    }
  });
  refreshBirthdayAccess();
  saveProgress();
  if (birthdayAccess < request.required) {
    redeemStatus.textContent = "Standard mode is unlocked. Enter the bonus code for Hard Mode.";
    redeemInput.focus();
    return;
  }
  redeemStatus.textContent = access === 2 ? "Hard Mode unlocked." : "Birthday track unlocked.";
  button.disabled = true;
  await new Promise(resolve => setTimeout(resolve, 260));
  if (redeemRequest !== request) return;
  redeemRequest = null;
  showScreen(request.screen, access === 2 ? (request.screen === "menu" ? "menu-hard" : "cover-hard") : request.buttonId);
};
byId("menu-gift").onclick = () => openRedeem();
byId("cover-gift").onclick = () => openRedeem();
refreshBirthdayAccess();
for (const role of Object.keys(fontDefaults)) {
  const select = byId("font-" + role);
  for (const face of fonts) {
    const option = document.createElement("option");
    option.value = face;
    option.textContent = face;
    select.append(option);
  }
  select.onchange = () => {
    if (!fonts.includes(select.value)) return;
    selectedFonts[role] = select.value;
    applyFonts();
    saveProgress();
  };
}
function applyFonts() {
  for (const [role, face] of Object.entries(selectedFonts)) {
    document.documentElement?.style.setProperty("--" + role + "-font", '"' + face + '"');
    byId("font-" + role).value = face;
  }
}
for (const buttonId of ["menu-fonts", "settings-fonts", "footer-fonts"]) {
  byId(buttonId).onclick = () => {
    const screen = currentScreen;
    byId("fonts-back").onclick = () => showScreen(screen, buttonId);
    showScreen("fonts", "fonts-title");
  };
}
byId("fonts-reset").onclick = () => {
  selectedFonts = {...fontDefaults};
  applyFonts();
  saveProgress();
};
applyFonts();
const updateWardrobeControls = setupWardrobeControls(() => look, (key, value) => {
  look[key] = value;
  updateLook();
  saveProgress();
});
function updateLook() {
  const name = characterName.trim() || "Your character";
  const art = avatarMarkup(look);
  byId("avatar-preview").innerHTML = art;
  byId("run-character").innerHTML = art;
  byId("player-summary").textContent = characterName.trim() ? "Playing as " + name : name;
  byId("wardrobe-character").textContent = name;
  byId("avatar-preview").setAttribute("aria-label", name + " wearing " + costumes[look.costume]);
  byId("wardrobe-choices").textContent = [costumes[look.costume], styles[look.style] + " · " + hairColors[look.hair][0] + " hair",
    eyeColors[look.eyes][0] + " eyes"].join(" · ");
  updateWardrobeControls();
}
const nameInput = byId("creator-name");
nameInput.value = characterName;
nameInput.oninput = () => {
  characterName = nameInput.value.slice(0, 24);
  updateLook();
  saveProgress();
};
for (const screen of ["cover","menu"]) {
  const buttonId = screen + "-create";
  byId(buttonId).onclick = () => {
    byId("wardrobe-back").onclick = () => showScreen(screen, buttonId);
    showScreen("wardrobe", "wardrobe-title");
  };
}
updateLook();
applyPreferences();
const launchMode = new URLSearchParams(location.search).get("mode");
if (launchMode === "arcade" || (launchMode !== "birthday" && introDone)) showScreen("menu");
window.addEventListener("beforeinstallprompt", event => {
  event.preventDefault();
  installPrompt = event;
  byId("install").hidden = false;
});
byId("install").onclick = async () => {
  if (!installPrompt) return;
  const prompt = installPrompt;
  installPrompt = null;
  byId("install").hidden = true;
  await prompt.prompt();
};
const offlineStatus = byId("offline-status");
const checkUpdates = byId("update-check");
const applyUpdate = byId("update-reload");
checkUpdates.disabled = true;
if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) {
  let reloading = false;
  function refreshOfflineStatus(registration) {
    applyUpdate.hidden = !registration.waiting;
    offlineStatus.textContent = registration.waiting ? "An update is ready. Apply it to reload the game." :
      registration.active ? "Ready to play offline." : "Saving songs and artwork for offline play…";
  }
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (reloading) location.reload();
  });
  navigator.serviceWorker.register("sw.js", {updateViaCache:"none"}).then(registration => {
    const watch = worker => worker?.addEventListener("statechange", () => {
      refreshOfflineStatus(registration);
      if (worker.state === "redundant" && !registration.active) {
        offlineStatus.textContent = "Offline setup didn’t finish. Check for updates to retry.";
      }
    });
    registration.addEventListener("updatefound", () => watch(registration.installing));
    watch(registration.installing);
    refreshOfflineStatus(registration);
    checkUpdates.disabled = false;
    checkUpdates.onclick = async () => {
      checkUpdates.disabled = true;
      offlineStatus.textContent = "Checking for updates…";
      try {
        await registration.update();
        refreshOfflineStatus(registration);
        if (!registration.waiting && !registration.installing && registration.active) {
          offlineStatus.textContent = "You’re up to date and ready to play offline.";
        }
      } catch {
        offlineStatus.textContent = registration.active ?
          "Update check unavailable. Saved songs are ready offline." :
          "Update check unavailable. Try again when you’re online.";
      } finally {
        checkUpdates.disabled = false;
      }
    };
    applyUpdate.onclick = () => {
      if (!registration.waiting) return;
      reloading = true;
      applyUpdate.disabled = true;
      registration.waiting.postMessage({type:"apply-update"});
    };
  }).catch(() => {
    offlineStatus.textContent = "Offline setup couldn’t start. Reload when you’re online to retry.";
  });
} else {
  offlineStatus.textContent = "Open this game from its website to enable offline play.";
}
