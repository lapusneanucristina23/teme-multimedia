let albums = [];        
let filteredAlbums = []; 
let currentAlbum = null;

const albumGrid = document.getElementById("albumGrid");
const statusMsg = document.getElementById("statusMsg");
const searchInput = document.getElementById("searchInput");
const sortSelect = document.getElementById("sortSelect");

const modalTitle = document.getElementById("modalTitle");
const modalStats = document.getElementById("modalStats");
const modalTracklist = document.getElementById("modalTracklist");
const playSpotifyBtn = document.getElementById("playSpotifyBtn");

const backToTopBtn = document.getElementById("backToTop");

const modalEl = document.getElementById("tracklistModal");
const tracklistModal = new bootstrap.Modal(modalEl);

function safeText(v) {
  return (v ?? "").toString();
}

function parseLengthToSeconds(len) {
  const s = safeText(len).trim();
  const match = s.match(/^(\d+):(\d{2})$/);
  if (!match) return 0;
  const minutes = Number(match[1]);
  const seconds = Number(match[2]);
  return minutes * 60 + seconds;
}

function formatSecondsToLength(totalSeconds) {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

function normalize(str) {
  return safeText(str).toLowerCase().trim();
}

async function loadLibrary() {
  statusMsg.textContent = "Loading albums...";
  try {
    const res = await fetch("library.json");
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();

    albums = Array.isArray(data) ? data : (data.albums || []);

    filteredAlbums = [...albums];
    applyFilterAndSort();
    statusMsg.textContent = "";
  } catch (err) {
    console.error(err);
    statusMsg.textContent = "Could not load library.json. Check file path and JSON format.";
  }
}

function renderAlbums(list) {
  albumGrid.innerHTML = "";

  if (!list.length) {
    statusMsg.textContent = "No albums match your search.";
    return;
  }
  statusMsg.textContent = "";

  const frag = document.createDocumentFragment();

  list.forEach((album, index) => {
    const artist = safeText(album.artist);
    const title = safeText(album.album);
    const thumb = safeText(album.thumbnail);
    const trackCount = (album.tracks || []).length;

    const col = document.createElement("div");
    col.className = "col-12 col-sm-6 col-lg-4";

    col.innerHTML = `
      <div class="card album-card bg-black text-light">
        <div class="album-media">
          <img src="assets/img/${thumb}" alt="${artist} - ${title}">
          <div class="album-overlay">${title}</div>
        </div>

        <div class="card-body">
          <h5 class="card-title mb-1">${artist}</h5>
          <p class="card-text text-secondary mb-2">${title}</p>
          <div class="small text-secondary">${trackCount} tracks</div>
        </div>

        <div class="card-footer">
          <button
            class="btn btn-success w-100 view-tracklist-btn"
            data-index="${index}"
            type="button">
            View Tracklist
          </button>
        </div>
      </div>
    `;

    frag.appendChild(col);
  });

  albumGrid.appendChild(frag);
}

albumGrid.addEventListener("click", (e) => {
  const btn = e.target.closest(".view-tracklist-btn");
  if (!btn) return;

  const index = Number(btn.dataset.index);
  const album = filteredAlbums[index];
  if (!album) return;

  openAlbumModal(album);
});

function openAlbumModal(album) {
  currentAlbum = album;

  const artist = safeText(album.artist);
  const title = safeText(album.album);
  const tracks = Array.isArray(album.tracks) ? album.tracks : [];

  modalTitle.textContent = `${artist} - ${title}`;

  const secondsArr = tracks.map(t => parseLengthToSeconds(t.length));
  const totalTracks = tracks.length;
  const totalSeconds = secondsArr.reduce((a, b) => a + b, 0);
  const avgSeconds = totalTracks ? Math.round(totalSeconds / totalTracks) : 0;

  let longest = null;
  let shortest = null;
  tracks.forEach((t) => {
    const sec = parseLengthToSeconds(t.length);
    if (!longest || seenLonger(sec, longest.sec)) longest = { t, sec };
    if (!shortest || seenShorter(sec, shortest.sec)) shortest = { t, sec };
  });

  function seenLonger(a, b) { return a > b; }
  function seenShorter(a, b) { return a < b; }

  modalStats.innerHTML = `
    <div class="row g-2">
      <div class="col-6 col-md-3">
        <div class="text-secondary small">Total tracks</div>
        <div class="fw-semibold">${totalTracks}</div>
      </div>
      <div class="col-6 col-md-3">
        <div class="text-secondary small">Total duration</div>
        <div class="fw-semibold">${formatSecondsToLength(totalSeconds)}</div>
      </div>
      <div class="col-6 col-md-3">
        <div class="text-secondary small">Avg track</div>
        <div class="fw-semibold">${formatSecondsToLength(avgSeconds)}</div>
      </div>
      <div class="col-6 col-md-3">
        <div class="text-secondary small">Range</div>
        <div class="fw-semibold">
          ${shortest ? safeText(shortest.t.length) : "0:00"} - ${longest ? safeText(longest.t.length) : "0:00"}
        </div>
      </div>
    </div>

    <div class="mt-2 small text-secondary">
      <span class="me-3">Shortest: <span class="text-light">${shortest ? safeText(shortest.t.title) : "-"}</span></span>
      <span>Longest: <span class="text-light">${longest ? safeText(longest.t.title) : "-"}</span></span>
    </div>
  `;

  modalTracklist.innerHTML = tracks.map((t, i) => {
    const num = t.number ?? (i + 1);
    const trackTitle = safeText(t.title);
    const length = safeText(t.length);
    const url = safeText(t.url);

    return `
      <tr>
        <td class="text-secondary">${num}</td>
        <td>
          <a class="track-link link-success" href="${url}" target="_blank" rel="noopener">
            ${trackTitle}
          </a>
        </td>
        <td class="text-secondary">${length}</td>
      </tr>
    `;
  }).join("");

  const firstUrl = tracks[0]?.url ? safeText(tracks[0].url) : "#";
  playSpotifyBtn.href = firstUrl;
  playSpotifyBtn.classList.toggle("disabled", firstUrl === "#");

  tracklistModal.show();
}

function applyFilterAndSort() {
  const q = normalize(searchInput.value);

  filteredAlbums = albums.filter(a => {
    const artist = normalize(a.artist);
    const title = normalize(a.album);
    return artist.includes(q) || title.includes(q);
  });

  const mode = sortSelect.value;
  filteredAlbums.sort((a, b) => {
    const artistA = normalize(a.artist);
    const artistB = normalize(b.artist);
    const albumA = normalize(a.album);
    const albumB = normalize(b.album);
    const tracksA = (a.tracks || []).length;
    const tracksB = (b.tracks || []).length;

    switch (mode) {
      case "artist-asc":
        return artistA.localeCompare(artistB) || albumA.localeCompare(albumB);
      case "album-asc":
        return albumA.localeCompare(albumB) || artistA.localeCompare(artistB);
      case "tracks-asc":
        return tracksA - tracksB || artistA.localeCompare(artistB);
      case "tracks-desc":
        return tracksB - tracksA || artistA.localeCompare(artistB);
      default:
        return 0;
    }
  });

  renderAlbums(filteredAlbums);
}

searchInput.addEventListener("input", applyFilterAndSort);
sortSelect.addEventListener("change", applyFilterAndSort);

window.addEventListener("scroll", () => {
  backToTopBtn.style.display = window.scrollY > 400 ? "block" : "none";
});

backToTopBtn.addEventListener("click", () => {
  window.scrollTo({ top: 0, behavior: "smooth" });
});

loadLibrary();
