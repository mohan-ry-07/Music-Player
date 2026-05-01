const audio = document.querySelector("#audioPlayer");
const playButton = document.querySelector("#playButton");
const prevButton = document.querySelector("#prevButton");
const nextButton = document.querySelector("#nextButton");
const muteButton = document.querySelector("#muteButton");
const progressBar = document.querySelector("#progressBar");
const volumeSlider = document.querySelector("#volumeSlider");
const volumeValue = document.querySelector("#volumeValue");
const currentTimeEl = document.querySelector("#currentTime");
const durationEl = document.querySelector("#duration");
const playlistEl = document.querySelector("#playlist");
const fileInput = document.querySelector("#fileInput");
const titleEl = document.querySelector("#trackTitle");
const artistEl = document.querySelector("#trackArtist");
const albumEl = document.querySelector("#trackAlbum");
const canvas = document.querySelector("#coverCanvas");
const ctx = canvas.getContext("2d");

const demoTracks = [
  {
    title: "Morning Circuit",
    artist: "Signal House",
    album: "Clean Lines EP",
    colorA: "#0b7a75",
    colorB: "#e05f4f",
    frequency: 220,
    pattern: [0, 4, 7, 11, 7, 4]
  },
  {
    title: "Window Light",
    artist: "Mira Vale",
    album: "Room Tone",
    colorA: "#364f6b",
    colorB: "#d39b2d",
    frequency: 174,
    pattern: [0, 3, 7, 10, 7, 3]
  },
  {
    title: "Late Platform",
    artist: "North Arcade",
    album: "Transit Notes",
    colorA: "#263238",
    colorB: "#8fb339",
    frequency: 196,
    pattern: [0, 5, 9, 12, 9, 5]
  }
];

let tracks = demoTracks.map((track, index) => ({
  ...track,
  id: crypto.randomUUID(),
  src: createToneTrack(track.frequency, track.pattern),
  duration: "0:24",
  removable: false,
  index
}));

let currentTrackIndex = 0;
let isSeeking = false;
audio.volume = Number(volumeSlider.value);

function createToneTrack(baseFrequency, pattern) {
  const sampleRate = 44100;
  const seconds = 24;
  const samples = sampleRate * seconds;
  const dataLength = samples * 2;
  const buffer = new ArrayBuffer(44 + dataLength);
  const view = new DataView(buffer);
  const noteLength = Math.floor(sampleRate * 0.5);

  writeText(view, 0, "RIFF");
  view.setUint32(4, 36 + dataLength, true);
  writeText(view, 8, "WAVE");
  writeText(view, 12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeText(view, 36, "data");
  view.setUint32(40, dataLength, true);

  for (let i = 0; i < samples; i += 1) {
    const note = pattern[Math.floor(i / noteLength) % pattern.length];
    const frequency = baseFrequency * 2 ** (note / 12);
    const phase = (i / sampleRate) * frequency * Math.PI * 2;
    const beat = Math.floor(i / (sampleRate * 0.25)) % 4 === 0 ? 0.2 : 0;
    const envelope = Math.min(1, i / 2000, (samples - i) / 6000);
    const sample = Math.sin(phase) * 0.22 + Math.sin(phase * 0.5) * 0.12 + beat;
    view.setInt16(44 + i * 2, sample * envelope * 32767, true);
  }

  return URL.createObjectURL(new Blob([view], { type: "audio/wav" }));
}

function writeText(view, offset, text) {
  [...text].forEach((char, index) => view.setUint8(offset + index, char.charCodeAt(0)));
}

function loadTrack(index, shouldPlay = false) {
  currentTrackIndex = (index + tracks.length) % tracks.length;
  const track = tracks[currentTrackIndex];

  audio.src = track.src;
  titleEl.textContent = track.title;
  artistEl.textContent = track.artist;
  albumEl.textContent = track.album;
  progressBar.value = 0;
  currentTimeEl.textContent = "0:00";
  durationEl.textContent = track.duration || "0:00";
  drawCover(track);
  renderPlaylist();

  if (shouldPlay) {
    audio.play().catch(() => setPlayState(false));
  } else {
    setPlayState(false);
  }
}

function setPlayState(isPlaying) {
  playButton.setAttribute("aria-label", isPlaying ? "Pause" : "Play");
  playButton.querySelector(".icon").className = `icon ${isPlaying ? "pause-icon" : "play-icon"}`;
}

function togglePlay() {
  if (audio.paused) {
    audio.play();
  } else {
    audio.pause();
  }
}

function formatTime(seconds) {
  if (!Number.isFinite(seconds)) {
    return "0:00";
  }

  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = Math.floor(seconds % 60).toString().padStart(2, "0");
  return `${minutes}:${remainingSeconds}`;
}

function updateProgress() {
  if (isSeeking || !audio.duration) {
    return;
  }

  progressBar.value = (audio.currentTime / audio.duration) * 100;
  currentTimeEl.textContent = formatTime(audio.currentTime);
  durationEl.textContent = formatTime(audio.duration);
}

function seek() {
  if (!audio.duration) {
    return;
  }

  audio.currentTime = (Number(progressBar.value) / 100) * audio.duration;
}

function updateVolume() {
  audio.volume = Number(volumeSlider.value);
  audio.muted = audio.volume === 0;
  volumeValue.textContent = `${Math.round(audio.volume * 100)}%`;
  muteButton.setAttribute("aria-label", audio.muted ? "Unmute" : "Mute");
  muteButton.querySelector(".icon").className = `icon volume-icon${audio.muted ? " muted-icon" : ""}`;
}

function renderPlaylist() {
  playlistEl.innerHTML = "";

  tracks.forEach((track, index) => {
    const item = document.createElement("li");
    item.className = `track-item${index === currentTrackIndex ? " active" : ""}`;

    const thumb = document.createElement("button");
    thumb.className = "track-thumb";
    thumb.type = "button";
    thumb.style.background = `linear-gradient(135deg, ${track.colorA}, ${track.colorB})`;
    thumb.setAttribute("aria-label", `Play ${track.title}`);
    thumb.addEventListener("click", () => loadTrack(index, true));

    const copy = document.createElement("button");
    copy.className = "track-main";
    copy.type = "button";
    copy.addEventListener("click", () => loadTrack(index, true));
    copy.innerHTML = `
      <span class="track-name">${escapeHtml(track.title)}</span>
      <span class="track-meta">${escapeHtml(track.artist)} / ${escapeHtml(track.album)}</span>
    `;

    const remove = document.createElement("button");
    remove.className = "remove-button";
    remove.type = "button";
    remove.textContent = "x";
    remove.setAttribute("aria-label", `Remove ${track.title}`);
    remove.disabled = !track.removable;
    remove.style.visibility = track.removable ? "visible" : "hidden";
    remove.addEventListener("click", () => removeTrack(track.id));

    item.append(thumb, copy, remove);
    playlistEl.append(item);
  });
}

function escapeHtml(value) {
  return value.replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "\"": "&quot;",
    "'": "&#039;"
  }[char]));
}

function removeTrack(id) {
  const index = tracks.findIndex((track) => track.id === id);
  if (index === -1) {
    return;
  }

  const [removed] = tracks.splice(index, 1);
  if (removed.removable) {
    URL.revokeObjectURL(removed.src);
  }

  if (tracks.length === 0) {
    audio.pause();
    titleEl.textContent = "Add a song";
    artistEl.textContent = "No tracks in playlist";
    albumEl.textContent = "Local files";
    playlistEl.innerHTML = "";
    drawCover({ colorA: "#667078", colorB: "#d9dfdd", title: "Add a song" });
    return;
  }

  const nextIndex = index <= currentTrackIndex ? currentTrackIndex - 1 : currentTrackIndex;
  loadTrack(Math.max(0, nextIndex), !audio.paused);
}

function addFiles(files) {
  [...files].forEach((file) => {
    const name = file.name.replace(/\.[^/.]+$/, "");
    const parts = name.split(" - ").map((part) => part.trim()).filter(Boolean);
    const title = parts.at(-1) || name;
    const artist = parts.length > 1 ? parts[0] : "Local artist";

    tracks.push({
      id: crypto.randomUUID(),
      title,
      artist,
      album: "Local files",
      src: URL.createObjectURL(file),
      colorA: randomColor(name, 0),
      colorB: randomColor(name, 1),
      removable: true
    });
  });

  renderPlaylist();
  if (tracks.length && !audio.src) {
    loadTrack(0);
  }
}

function randomColor(text, offset) {
  const palette = ["#0b7a75", "#e05f4f", "#d39b2d", "#364f6b", "#8fb339", "#7c3f58"];
  const total = [...text].reduce((sum, char) => sum + char.charCodeAt(0), 0);
  return palette[(total + offset * 3) % palette.length];
}

function drawCover(track) {
  const width = canvas.width;
  const height = canvas.height;
  const gradient = ctx.createLinearGradient(0, 0, width, height);
  gradient.addColorStop(0, track.colorA);
  gradient.addColorStop(1, track.colorB);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);

  ctx.globalAlpha = 0.24;
  ctx.fillStyle = "#ffffff";
  for (let i = 0; i < 8; i += 1) {
    const y = 70 + i * 44;
    ctx.fillRect(58, y, width - 116, 12 + (i % 3) * 10);
  }

  ctx.globalAlpha = 1;
  ctx.fillStyle = "rgba(0, 0, 0, 0.34)";
  ctx.fillRect(0, height - 132, width, 132);
  ctx.fillStyle = "#ffffff";
  ctx.font = "700 42px sans-serif";
  ctx.fillText(track.title.slice(0, 18), 42, height - 76);
  ctx.font = "500 24px sans-serif";
  ctx.fillText(track.artist ? track.artist.slice(0, 24) : "Pulse", 42, height - 38);
}

playButton.addEventListener("click", togglePlay);
prevButton.addEventListener("click", () => loadTrack(currentTrackIndex - 1, true));
nextButton.addEventListener("click", () => loadTrack(currentTrackIndex + 1, true));
muteButton.addEventListener("click", () => {
  audio.muted = !audio.muted;
  muteButton.setAttribute("aria-label", audio.muted ? "Unmute" : "Mute");
  muteButton.querySelector(".icon").className = `icon volume-icon${audio.muted ? " muted-icon" : ""}`;
});
volumeSlider.addEventListener("input", updateVolume);
progressBar.addEventListener("input", () => {
  isSeeking = true;
  if (audio.duration) {
    currentTimeEl.textContent = formatTime((Number(progressBar.value) / 100) * audio.duration);
  }
});
progressBar.addEventListener("change", () => {
  seek();
  isSeeking = false;
});
fileInput.addEventListener("change", (event) => addFiles(event.target.files));

audio.addEventListener("play", () => setPlayState(true));
audio.addEventListener("pause", () => setPlayState(false));
audio.addEventListener("timeupdate", updateProgress);
audio.addEventListener("loadedmetadata", updateProgress);
audio.addEventListener("ended", () => loadTrack(currentTrackIndex + 1, true));

updateVolume();
loadTrack(0);
