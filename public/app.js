const DB_NAME = 'SonicBeatPersistentDB';
const DB_VERSION = 3;
const TRACK_STORE = 'tracks';
const PLAYLIST_STORE = 'playlists';
const MAX_AUTO_CACHE_BYTES = 25 * 1024 * 1024;
const MAX_AUTO_MIRROR_COUNT = 25;

const state = {
  tracks: [],
  playlists: [],
  view: 'home', // 'home' | 'all' | 'favorites' | 'recent' | 'artists' | 'playlist:<id>' | 'artist:<name>'
  libChip: 'all', // 'all' | 'playlists' | 'liked'
  search: '',
  history: ['home'],
  historyIndex: 0,
  currentTrackId: null,
  playQueueIds: [],
  isPlaying: false,
  shuffle: false,
  repeat: 'off', // 'off' | 'all' | 'one'
  queueOpen: false,
  libraryDrawerOpen: false,
  serverMode: true,
  currentUser: null,
  libraryLoaded: false,
  durations: {},
  blobUrls: new Map(),
  modalState: {
    playlistMode: 'create', // 'create' | 'rename'
    editingPlaylistId: null,
    pickerTrackId: null,
    editingTrackId: null
  }
};

const els = {
  appShell: document.getElementById('appShell'),
  brandHomeBtn: document.getElementById('brandHomeBtn'),
  fileInput: document.getElementById('fileInput'),
  uploadBtn: document.getElementById('uploadBtn'),
  heroUploadBtn: document.getElementById('heroUploadBtn'),
  emptyUploadBtn: document.getElementById('emptyUploadBtn'),
  heroNewPlaylistBtn: document.getElementById('heroNewPlaylistBtn'),
  createPlaylistBtn: document.getElementById('createPlaylistBtn'),
  drawerCreatePlaylistBtn: document.getElementById('drawerCreatePlaylistBtn'),
  libraryDrawerBtn: document.getElementById('libraryDrawerBtn'),
  closeLibraryDrawerBtn: document.getElementById('closeLibraryDrawerBtn'),
  libraryDrawer: document.getElementById('libraryDrawer'),
  dropZone: document.getElementById('dropZone'),
  uploadStatus: document.getElementById('uploadStatus'),
  uploadStatusText: document.getElementById('uploadStatusText'),
  searchInput: document.getElementById('searchInput'),
  navItems: Array.from(document.querySelectorAll('.down-nav-item[data-view]')),
  downBarPlaylists: document.getElementById('downBarPlaylists'),
  libChips: Array.from(document.querySelectorAll('[data-lib-chip]')),
  sidebarLibraryList: document.getElementById('sidebarLibraryList'),
  navBackBtn: document.getElementById('navBackBtn'),
  navForwardBtn: document.getElementById('navForwardBtn'),
  countAll: document.getElementById('countAll'),
  countLiked: document.getElementById('countLiked'),
  countArtists: document.getElementById('countArtists'),
  storageModePill: document.getElementById('storageModePill'),

  // Sections
  homeSection: document.getElementById('homeSection'),
  greetingTitle: document.getElementById('greetingTitle'),
  quickGrid: document.getElementById('quickGrid'),
  artistsShelfWrap: document.getElementById('artistsShelfWrap'),
  artistsShelf: document.getElementById('artistsShelf'),
  seeAllArtistsBtn: document.getElementById('seeAllArtistsBtn'),
  collectionHeader: document.getElementById('collectionHeader'),
  collectionCoverImg: document.getElementById('collectionCoverImg'),
  collectionType: document.getElementById('collectionType'),
  collectionTitle: document.getElementById('collectionTitle'),
  collectionDesc: document.getElementById('collectionDesc'),
  collectionStats: document.getElementById('collectionStats'),
  collectionActions: document.getElementById('collectionActions'),
  collectionPlayBtn: document.getElementById('collectionPlayBtn'),
  collectionShuffleBtn: document.getElementById('collectionShuffleBtn'),
  downloadCollectionBtn: document.getElementById('downloadCollectionBtn'),
  renamePlaylistBtn: document.getElementById('renamePlaylistBtn'),
  deletePlaylistBtn: document.getElementById('deletePlaylistBtn'),
  artistsDirectorySection: document.getElementById('artistsDirectorySection'),
  artistsDirectoryCount: document.getElementById('artistsDirectoryCount'),
  artistsDirectoryGrid: document.getElementById('artistsDirectoryGrid'),
  tracksSection: document.getElementById('tracksSection'),
  tracksHeader: document.getElementById('tracksHeader'),
  libraryTitle: document.getElementById('libraryTitle'),
  librarySubtitle: document.getElementById('librarySubtitle'),
  emptyState: document.getElementById('emptyState'),
  emptyStateTitle: document.getElementById('emptyStateTitle'),
  emptyStateDesc: document.getElementById('emptyStateDesc'),
  trackListWrap: document.getElementById('trackListWrap'),
  trackList: document.getElementById('trackList'),

  // Queue
  queuePanel: document.getElementById('queuePanel'),
  queueToggleBtn: document.getElementById('queueToggleBtn'),
  closeQueueBtn: document.getElementById('closeQueueBtn'),
  queueNowPlaying: document.getElementById('queueNowPlaying'),
  queueUpNext: document.getElementById('queueUpNext'),

  // Player
  audio: document.getElementById('audioPlayer'),
  playerArtWrap: document.getElementById('playerArtWrap'),
  playerTitle: document.getElementById('playerTitle'),
  playerArtistBtn: document.getElementById('playerArtistBtn'),
  playerFavBtn: document.getElementById('playerFavBtn'),
  playerAddPlaylistBtn: document.getElementById('playerAddPlaylistBtn'),
  playerDownloadBtn: document.getElementById('playerDownloadBtn'),
  playPauseBtn: document.getElementById('playPauseBtn'),
  playIcon: document.getElementById('playIcon'),
  pauseIcon: document.getElementById('pauseIcon'),
  prevBtn: document.getElementById('prevBtn'),
  nextBtn: document.getElementById('nextBtn'),
  shuffleBtn: document.getElementById('shuffleBtn'),
  repeatBtn: document.getElementById('repeatBtn'),
  seekBar: document.getElementById('seekBar'),
  currentTime: document.getElementById('currentTime'),
  totalDuration: document.getElementById('totalDuration'),
  muteBtn: document.getElementById('muteBtn'),
  volHighIcon: document.getElementById('volHighIcon'),
  volMuteIcon: document.getElementById('volMuteIcon'),
  volumeBar: document.getElementById('volumeBar'),
  liveDot: document.getElementById('liveDot'),
  visualizerCanvas: document.getElementById('visualizerCanvas'),
  toastContainer: document.getElementById('toastContainer'),

  // Modals
  playlistModal: document.getElementById('playlistModal'),
  playlistModalTitle: document.getElementById('playlistModalTitle'),
  playlistForm: document.getElementById('playlistForm'),
  playlistNameInput: document.getElementById('playlistNameInput'),
  playlistDescInput: document.getElementById('playlistDescInput'),
  closePlaylistModalBtn: document.getElementById('closePlaylistModalBtn'),
  cancelPlaylistModalBtn: document.getElementById('cancelPlaylistModalBtn'),

  addToPlaylistModal: document.getElementById('addToPlaylistModal'),
  addToPlaylistTrackName: document.getElementById('addToPlaylistTrackName'),
  playlistPickerList: document.getElementById('playlistPickerList'),
  closeAddToPlaylistBtn: document.getElementById('closeAddToPlaylistBtn'),
  doneAddToPlaylistBtn: document.getElementById('doneAddToPlaylistBtn'),
  quickCreateFromPickerBtn: document.getElementById('quickCreateFromPickerBtn'),

  editTrackModal: document.getElementById('editTrackModal'),
  editTrackForm: document.getElementById('editTrackForm'),
  editTrackTitleInput: document.getElementById('editTrackTitleInput'),
  editTrackArtistInput: document.getElementById('editTrackArtistInput'),
  closeEditTrackBtn: document.getElementById('closeEditTrackBtn'),
  cancelEditTrackBtn: document.getElementById('cancelEditTrackBtn'),

  analyzeDuplicatesBtn: document.getElementById('analyzeDuplicatesBtn'),
  collectionDedupeBtn: document.getElementById('collectionDedupeBtn'),
  duplicatesModal: document.getElementById('duplicatesModal'),
  duplicatesSummaryText: document.getElementById('duplicatesSummaryText'),
  duplicatesList: document.getElementById('duplicatesList'),
  closeDuplicatesModalBtn: document.getElementById('closeDuplicatesModalBtn'),
  cancelDuplicatesBtn: document.getElementById('cancelDuplicatesBtn'),
  removeExactDuplicatesBtn: document.getElementById('removeExactDuplicatesBtn'),
  removeSimilarDuplicatesBtn: document.getElementById('removeSimilarDuplicatesBtn'),

  // Auth & Beat Intro Screen
  authScreen: document.getElementById('authScreen'),
  authBeatCanvas: document.getElementById('authBeatCanvas'),
  authCard: document.getElementById('authCard'),
  authFormsBody: document.getElementById('authFormsBody'),
  beatSoundToggle: document.getElementById('beatSoundToggle'),
  beatSoundLabel: document.getElementById('beatSoundLabel'),
  showLoginTabBtn: document.getElementById('showLoginTabBtn'),
  showSignupTabBtn: document.getElementById('showSignupTabBtn'),
  authError: document.getElementById('authError'),
  loginForm: document.getElementById('loginForm'),
  signupForm: document.getElementById('signupForm'),
  loginEmailInput: document.getElementById('loginEmailInput'),
  loginPasswordInput: document.getElementById('loginPasswordInput'),
  signupNameInput: document.getElementById('signupNameInput'),
  signupEmailInput: document.getElementById('signupEmailInput'),
  signupGenreSelect: document.getElementById('signupGenreSelect'),
  signupPasswordInput: document.getElementById('signupPasswordInput'),
  userBadgePill: document.getElementById('userBadgePill'),
  userBadgeText: document.getElementById('userBadgeText'),
  logoutBtn: document.getElementById('logoutBtn'),
  authApkBar: document.getElementById('authApkBar'),
  authApkLabel: document.getElementById('authApkLabel'),
  authDownloadApkBtn: document.getElementById('authDownloadApkBtn'),
  authConnectServerBtn: document.getElementById('authConnectServerBtn'),
  topbarDownloadApkBtn: document.getElementById('topbarDownloadApkBtn'),
  heroDownloadApkBtn: document.getElementById('heroDownloadApkBtn')
};

const androidBridge = window.SonicBeatAndroid || null;
const isAndroidApp = Boolean(
  androidBridge && typeof androidBridge.isAndroidApp === 'function' && androidBridge.isAndroidApp()
);
const isAndroidBundledLocal = Boolean(
  androidBridge && typeof androidBridge.isBundledLocal === 'function' && androidBridge.isBundledLocal()
);

// Web Audio API Visualizer
let audioCtx = null;
let analyser = null;
let dataArray = null;
let sourceNode = null;

function initVisualizer() {
  if (audioCtx) return;
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) return;

  try {
    audioCtx = new AudioContext();
    analyser = audioCtx.createAnalyser();
    analyser.fftSize = 64;
    sourceNode = audioCtx.createMediaElementSource(els.audio);
    sourceNode.connect(analyser);
    analyser.connect(audioCtx.destination);
    dataArray = new Uint8Array(analyser.frequencyBinCount);
    drawVisualizer();
  } catch {
    // Fallback if MediaElementSource cannot attach
  }
}

function drawVisualizer() {
  requestAnimationFrame(drawVisualizer);
  const canvas = els.visualizerCanvas;
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  const bars = 16;
  const gap = 3;
  const barWidth = (w - gap * (bars - 1)) / bars;

  if (analyser && dataArray && state.isPlaying) {
    analyser.getByteFrequencyData(dataArray);
  }

  for (let i = 0; i < bars; i++) {
    const val = state.isPlaying && dataArray ? dataArray[i] / 255 : 0.12 + 0.06 * Math.sin(Date.now() / 400 + i);
    const barH = Math.max(3, val * (h - 2));
    const x = i * (barWidth + gap);
    const y = h - barH;

    const grad = ctx.createLinearGradient(0, y, 0, h);
    grad.addColorStop(0, '#ffe082');
    grad.addColorStop(0.55, '#f5c542');
    grad.addColorStop(1, '#a67210');

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(x, y, barWidth, barH, 3);
    ctx.fill();
  }
}

function showToast(message, isError = false) {
  const toast = document.createElement('div');
  toast.className = `toast${isError ? ' error' : ''}`;
  toast.textContent = message;
  els.toastContainer.appendChild(toast);
  setTimeout(() => toast.remove(), 3400);
}

function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function formatBytes(bytes) {
  if (!bytes) return '—';
  const mb = bytes / (1024 * 1024);
  if (mb >= 1024) return `${(mb / 1024).toFixed(2)} GB`;
  return mb >= 1 ? `${mb.toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function formatExtension(track) {
  const name = track.originalName || track.title || '';
  const dot = name.lastIndexOf('.');
  return dot !== -1 ? name.slice(dot + 1).toUpperCase() : 'AUDIO';
}

function generateId() {
  if (crypto.randomUUID) return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function parseFileMeta(file) {
  const base = file.name.replace(/\.[^.]+$/, '').replace(/[_]+/g, ' ').trim();
  if (base.includes(' - ')) {
    const [artist, ...rest] = base.split(' - ');
    return {
      title: rest.join(' - ').trim() || base || 'Untitled Track',
      artist: artist.trim() || 'Local Device'
    };
  }
  return {
    title: base || 'Untitled Track',
    artist: 'Local Device'
  };
}

function updateGreeting() {
  const hour = new Date().getHours();
  let base = 'Good evening';
  if (hour < 12) base = 'Good morning';
  else if (hour < 18) base = 'Good afternoon';
  const name = state.currentUser && state.currentUser.name ? `, ${state.currentUser.name}` : '';
  els.greetingTitle.textContent = `${base}${name}`;
}

function getOrCreateBlobUrl(id, blob) {
  if (state.blobUrls.has(id)) {
    return state.blobUrls.get(id);
  }
  const url = URL.createObjectURL(blob);
  state.blobUrls.set(id, url);
  return url;
}

function revokeBlobUrl(id) {
  const url = state.blobUrls.get(id);
  if (url) {
    URL.revokeObjectURL(url);
    state.blobUrls.delete(id);
  }
}

async function requestPersistentBrowserStorage() {
  try {
    if (navigator.storage && navigator.storage.persist) {
      await navigator.storage.persist();
    }
  } catch {
    // Ignore unsupported browsers
  }
}

function openDevicePicker() {
  els.fileInput.value = '';
  els.fileInput.click();
}

// IndexedDB Store (tracks + playlists)
function openLocalDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(TRACK_STORE)) {
        db.createObjectStore(TRACK_STORE, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(PLAYLIST_STORE)) {
        db.createObjectStore(PLAYLIST_STORE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function getAllFromStore(storeName) {
  const db = await openLocalDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const req = tx.objectStore(storeName).getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
}

async function putInStore(storeName, record) {
  const db = await openLocalDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).put(record);
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
  });
}

async function deleteFromStore(storeName, id) {
  const db = await openLocalDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).delete(id);
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
  });
}

async function getLocalBackupBlobUrl(id) {
  const db = await openLocalDB();
  return new Promise((resolve) => {
    const tx = db.transaction(TRACK_STORE, 'readonly');
    const req = tx.objectStore(TRACK_STORE).get(id);
    req.onsuccess = () => {
      const rec = req.result;
      if (rec && rec.blob) {
        resolve(getOrCreateBlobUrl(id, rec.blob));
      } else {
        resolve(null);
      }
    };
    req.onerror = () => resolve(null);
  });
}

async function computeBrowserSha256(blob) {
  try {
    if (!crypto.subtle || !blob.arrayBuffer) return null;
    const buf = await blob.arrayBuffer();
    const hashBuf = await crypto.subtle.digest('SHA-256', buf);
    return Array.from(new Uint8Array(hashBuf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  } catch {
    return null;
  }
}

async function uploadTrackToServer(record) {
  const res = await fetch('/api/upload', {
    method: 'POST',
    headers: {
      'Content-Type': record.mimeType || 'application/octet-stream',
      'X-File-Name': encodeURIComponent(record.originalName),
      'X-Track-Id': encodeURIComponent(record.id),
      'X-Track-Title': encodeURIComponent(record.title),
      'X-Track-Artist': encodeURIComponent(record.artist),
      'X-Track-Favorite': String(Boolean(record.favorite)),
      'X-Track-Uploaded-At': encodeURIComponent(record.uploadedAt),
      'X-Auto-Clean': 'true'
    },
    body: record.blob
  });
  const payload = await res.json();
  if (!res.ok) {
    throw new Error(payload.error || `Failed to upload ${record.originalName}`);
  }
  return payload;
}

async function mirrorTrackLocally(track) {
  if (!track || (track.size && track.size > MAX_AUTO_CACHE_BYTES)) return;
  try {
    const existing = await getLocalBackupBlobUrl(track.id);
    if (existing) return;
    const res = await fetch(track.url);
    if (!res.ok) return;
    const blob = await res.blob();
    await putInStore(TRACK_STORE, {
      id: track.id,
      originalName: track.originalName,
      title: track.title,
      artist: track.artist,
      size: track.size || blob.size,
      mimeType: track.mimeType || blob.type || 'audio/mpeg',
      uploadedAt: track.uploadedAt,
      favorite: Boolean(track.favorite),
      blob
    });
  } catch {
    // Non-blocking background mirror
  }
}

async function mirrorServerTracksLocally(serverTracks, localIds) {
  let mirrored = 0;
  for (const track of serverTracks) {
    if (mirrored >= MAX_AUTO_MIRROR_COUNT) break;
    if (localIds.has(track.id) || (track.size && track.size > MAX_AUTO_CACHE_BYTES)) continue;
    await mirrorTrackLocally(track);
    mirrored += 1;
  }
}

async function restoreMissingToServer(missingTracks, missingPlaylists) {
  let restoredCount = 0;
  for (const rec of missingTracks) {
    try {
      const payload = await uploadTrackToServer(rec);
      const serverTrack = payload.tracks && payload.tracks[0];
      const idx = state.tracks.findIndex((t) => t.id === rec.id);
      if (idx !== -1 && serverTrack) {
        state.tracks[idx] = serverTrack;
        restoredCount += 1;
      } else if (idx !== -1 && payload.skippedDuplicates && payload.skippedDuplicates.length) {
        // Local backup matched an existing song on server; remove duplicate backup
        state.tracks.splice(idx, 1);
        await deleteFromStore(TRACK_STORE, rec.id).catch(() => {});
        revokeBlobUrl(rec.id);
      }
    } catch {
      // Keep local playback working
    }
  }
  for (const pl of missingPlaylists) {
    try {
      await fetch('/api/playlists', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(pl)
      });
    } catch {
      // ignore
    }
  }
  if (restoredCount > 0) {
    showToast(`Restored ${restoredCount} persisted track${restoredCount > 1 ? 's' : ''} after restart.`);
    renderAll();
  }
}

function loadOfflineLibrary(localRecords, localPlaylists) {
  state.serverMode = false;
  els.storageModePill.textContent = isAndroidApp ? 'Mobile Offline' : 'Offline Persistent';
  state.tracks = localRecords
    .filter((r) => r.blob)
    .sort((a, b) => new Date(b.uploadedAt) - new Date(a.uploadedAt))
    .map((item) => ({
      ...item,
      url: getOrCreateBlobUrl(item.id, item.blob)
    }));
  state.playlists = localPlaylists;
  renderAll();
  probeDurations();
}

async function fetchLibrary() {
  await requestPersistentBrowserStorage();
  const [localRecords, localPlaylists] = await Promise.all([
    getAllFromStore(TRACK_STORE).catch(() => []),
    getAllFromStore(PLAYLIST_STORE).catch(() => [])
  ]);
  const localById = new Map(localRecords.map((r) => [r.id, r]));

  if (isAndroidBundledLocal) {
    loadOfflineLibrary(localRecords, localPlaylists);
    return;
  }

  try {
    const [tracksRes, playlistsRes, infoRes] = await Promise.all([
      fetch('/api/tracks'),
      fetch('/api/playlists'),
      fetch('/api/storage-info').catch(() => null)
    ]);
    if (!tracksRes.ok) throw new Error('Server unavailable');

    const tracksData = await tracksRes.json();
    const playlistsData = playlistsRes.ok ? await playlistsRes.json() : { playlists: [] };

    const serverTracks = tracksData.tracks || [];
    const serverPlaylists = playlistsData.playlists || [];

    const serverTrackIds = new Set(serverTracks.map((t) => t.id));
    const missingTracks = localRecords.filter((rec) => !serverTrackIds.has(rec.id) && rec.blob);
    const restoredViewTracks = missingTracks.map((rec) => ({
      ...rec,
      url: getOrCreateBlobUrl(rec.id, rec.blob)
    }));

    const serverPlaylistIds = new Set(serverPlaylists.map((p) => p.id));
    const missingPlaylists = localPlaylists.filter((pl) => !serverPlaylistIds.has(pl.id));

    state.serverMode = true;
    state.tracks = [...restoredViewTracks, ...serverTracks];
    state.playlists = [...missingPlaylists, ...serverPlaylists];

    for (const pl of serverPlaylists) {
      putInStore(PLAYLIST_STORE, pl).catch(() => {});
    }

    let storageLabel = 'Dual Persistent';
    if (infoRes && infoRes.ok) {
      const info = await infoRes.json();
      if (info.dataDirConfigured) storageLabel = 'Persistent Volume';
    }
    els.storageModePill.textContent = storageLabel;

    renderAll();
    probeDurations();

    if (missingTracks.length > 0 || missingPlaylists.length > 0) {
      restoreMissingToServer(missingTracks, missingPlaylists);
    }
    if (serverTracks.length > 0) {
      mirrorServerTracksLocally(serverTracks, new Set(localById.keys()));
    }
  } catch {
    loadOfflineLibrary(localRecords, localPlaylists);
  }
}

let durationProbeActive = false;
function probeDurations() {
  if (durationProbeActive) return;
  const pending = state.tracks.filter((t) => !state.durations[t.id]);
  if (!pending.length) return;
  durationProbeActive = true;

  const CONCURRENCY = 3;
  let cursor = 0;

  function runNext() {
    if (cursor >= pending.length) {
      durationProbeActive = false;
      return;
    }
    const track = pending[cursor++];
    const probe = new Audio();
    probe.preload = 'metadata';
    probe.src = track.url;
    const finish = () => {
      probe.src = '';
      runNext();
    };
    probe.onloadedmetadata = () => {
      if (Number.isFinite(probe.duration)) {
        state.durations[track.id] = probe.duration;
        const cell = document.querySelector(`[data-duration-id="${track.id}"]`);
        if (cell) cell.textContent = formatTime(probe.duration);
      }
      finish();
    };
    probe.onerror = finish;
  }

  for (let i = 0; i < Math.min(CONCURRENCY, pending.length); i++) {
    runNext();
  }
}

// Navigation History
function navigateTo(view, pushHistory = true) {
  if (state.view === view) return;
  state.view = view;
  if (pushHistory) {
    state.history = state.history.slice(0, state.historyIndex + 1);
    state.history.push(view);
    state.historyIndex = state.history.length - 1;
  }
  renderAll();
  document.getElementById('mainScroll').scrollTop = 0;
}

function goBack() {
  if (state.historyIndex <= 0) return;
  state.historyIndex -= 1;
  navigateTo(state.history[state.historyIndex], false);
}

function goForward() {
  if (state.historyIndex >= state.history.length - 1) return;
  state.historyIndex += 1;
  navigateTo(state.history[state.historyIndex], false);
}

// Computed Library Views
function getArtistsMap() {
  const map = new Map();
  for (const track of state.tracks) {
    const artist = (track.artist || 'Local Device').trim();
    if (!map.has(artist)) {
      map.set(artist, []);
    }
    map.get(artist).push(track);
  }
  return map;
}

function getTracksForView(view = state.view) {
  let list = [];
  if (view === 'home' || view === 'all') {
    list = [...state.tracks];
  } else if (view === 'favorites') {
    list = state.tracks.filter((t) => t.favorite);
  } else if (view === 'recent') {
    list = [...state.tracks].sort((a, b) => new Date(b.uploadedAt) - new Date(a.uploadedAt));
  } else if (view.startsWith('playlist:')) {
    const pid = view.slice('playlist:'.length);
    const pl = state.playlists.find((p) => p.id === pid);
    if (pl) {
      const byId = new Map(state.tracks.map((t) => [t.id, t]));
      list = pl.trackIds.map((id) => byId.get(id)).filter(Boolean);
    }
  } else if (view.startsWith('artist:')) {
    const artistName = view.slice('artist:'.length);
    list = state.tracks.filter((t) => (t.artist || 'Local Device').trim() === artistName);
  }

  const q = state.search.trim().toLowerCase();
  if (q) {
    list = list.filter((t) =>
      `${t.title} ${t.artist} ${t.originalName}`.toLowerCase().includes(q)
    );
  }
  return list;
}

// Download Music
function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

async function downloadTrack(track) {
  if (!track) return;
  try {
    let href = track.downloadUrl;
    const revokeAfter = false;

    if (!state.serverMode || !href) {
      const localUrl = await getLocalBackupBlobUrl(track.id);
      href = localUrl || track.url;
    }

    if (!href) {
      showToast('Audio file unavailable for download.', true);
      return;
    }

    const fileName = track.originalName || `${track.title}.mp3`;
    if (isAndroidApp && typeof androidBridge.saveBase64File === 'function' && (!state.serverMode || href.startsWith('blob:'))) {
      const res = await fetch(href);
      const blob = await res.blob();
      const dataUrl = await blobToDataUrl(blob);
      androidBridge.saveBase64File(dataUrl, fileName, track.mimeType || blob.type || 'audio/mpeg');
      return;
    }

    const link = document.createElement('a');
    link.href = href;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();

    if (revokeAfter) {
      setTimeout(() => URL.revokeObjectURL(href), 2000);
    }
    showToast(`Downloading "${track.title}"`);
  } catch {
    showToast('Download failed.', true);
  }
}

async function downloadCurrentCollection() {
  const tracks = getTracksForView();
  if (!tracks.length) {
    showToast('No songs in this view to download.', true);
    return;
  }
  const maxBatch = Math.min(tracks.length, 20);
  if (tracks.length > 20) {
    showToast(`Downloading first 20 songs of ${tracks.length} to prevent browser blocking.`);
  } else {
    showToast(`Downloading ${maxBatch} song${maxBatch > 1 ? 's' : ''}...`);
  }
  for (let i = 0; i < maxBatch; i++) {
    await downloadTrack(tracks[i]);
    await new Promise((r) => setTimeout(r, 350));
  }
}

// Upload with automatic duplicate analysis & removal
async function handleFileUpload(fileList) {
  const files = Array.from(fileList || []).filter((f) => {
    if (f.type.startsWith('audio/')) return true;
    return /\.(mp3|wav|ogg|oga|flac|m4a|aac|opus|webm|wma)$/i.test(f.name);
  });

  if (!files.length) {
    showToast('Please select valid audio files (MP3, WAV, FLAC, OGG, M4A).', true);
    return;
  }

  await requestPersistentBrowserStorage();
  els.uploadStatus.classList.remove('hidden');
  els.uploadStatusText.textContent = `Analyzing & uploading ${files.length} song${files.length > 1 ? 's' : ''} for duplicates...`;

  try {
    const added = [];
    const skippedDuplicates = [];
    const cleanedIds = new Set();
    const knownLocalHashes = new Set(state.tracks.map((t) => t.contentHash).filter(Boolean));

    for (const file of files) {
      const contentHash = await computeBrowserSha256(file);
      if (contentHash && knownLocalHashes.has(contentHash)) {
        skippedDuplicates.push({ filename: file.name, reason: 'Identical song already in library' });
        continue;
      }

      const { title, artist } = parseFileMeta(file);
      const record = {
        id: generateId(),
        originalName: file.name,
        title,
        artist,
        size: file.size,
        mimeType: file.type || 'audio/mpeg',
        contentHash: contentHash || undefined,
        uploadedAt: new Date().toISOString(),
        favorite: false,
        blob: file
      };

      if (state.serverMode) {
        try {
          const payload = await uploadTrackToServer(record);
          if (payload.skippedDuplicates && payload.skippedDuplicates.length) {
            skippedDuplicates.push(...payload.skippedDuplicates);
            continue;
          }
          if (payload.cleanedDuplicateIds && payload.cleanedDuplicateIds.length) {
            payload.cleanedDuplicateIds.forEach((id) => cleanedIds.add(id));
          }
          if (payload.tracks && payload.tracks.length) {
            const serverTrack = payload.tracks[0];
            if (serverTrack.contentHash) knownLocalHashes.add(serverTrack.contentHash);
            await putInStore(TRACK_STORE, { ...record, id: serverTrack.id, contentHash: serverTrack.contentHash });
            added.push(serverTrack);
          }
        } catch {
          if (contentHash) knownLocalHashes.add(contentHash);
          await putInStore(TRACK_STORE, record);
          added.push({ ...record, url: getOrCreateBlobUrl(record.id, file) });
        }
      } else {
        if (contentHash) knownLocalHashes.add(contentHash);
        await putInStore(TRACK_STORE, record);
        added.push({ ...record, url: getOrCreateBlobUrl(record.id, file) });
      }
    }

    if (cleanedIds.size > 0) {
      for (const remId of cleanedIds) {
        await deleteFromStore(TRACK_STORE, remId).catch(() => {});
        revokeBlobUrl(remId);
      }
      state.tracks = state.tracks.filter((t) => !cleanedIds.has(t.id));
    }

    state.tracks = [...added, ...state.tracks];

    if (state.view.startsWith('playlist:') && added.length) {
      const pid = state.view.slice('playlist:'.length);
      for (const tr of added) {
        await addTrackToPlaylist(pid, tr.id, true);
      }
    }

    renderAll();
    probeDurations();

    const dupTotal = skippedDuplicates.length + cleanedIds.size;
    if (added.length && dupTotal) {
      showToast(`Added ${added.length} new song${added.length > 1 ? 's' : ''}; skipped/removed ${dupTotal} duplicate${dupTotal > 1 ? 's' : ''}.`);
    } else if (dupTotal && !added.length) {
      showToast(`Skipped ${dupTotal} duplicate song${dupTotal > 1 ? 's' : ''} (already in your library).`);
    } else {
      showToast(`Uploaded ${added.length} song${added.length > 1 ? 's' : ''} to Sonic Beat!`);
    }

    if (added.length > 0 && !state.currentTrackId) {
      playTrackById(added[0].id);
    }
  } catch (err) {
    showToast(err.message || 'Upload failed.', true);
  } finally {
    els.uploadStatus.classList.add('hidden');
  }
}

// Playlist CRUD
async function createPlaylist(name, description = '') {
  const now = new Date().toISOString();
  let playlist = {
    id: generateId(),
    name: name.trim(),
    description: description.trim(),
    trackIds: [],
    createdAt: now,
    updatedAt: now
  };

  if (state.serverMode) {
    try {
      const res = await fetch('/api/playlists', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(playlist)
      });
      if (res.ok) {
        playlist = (await res.json()).playlist;
      }
    } catch {
      // fallback to local
    }
  }

  await putInStore(PLAYLIST_STORE, playlist).catch(() => {});
  state.playlists.unshift(playlist);
  renderAll();
  showToast(`Created playlist "${playlist.name}"`);
  return playlist;
}

async function renamePlaylist(id, name, description) {
  const pl = state.playlists.find((p) => p.id === id);
  if (!pl) return;
  pl.name = name.trim();
  pl.description = description.trim();
  pl.updatedAt = new Date().toISOString();

  await putInStore(PLAYLIST_STORE, pl).catch(() => {});
  if (state.serverMode) {
    await fetch(`/api/playlists/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: pl.name, description: pl.description })
    }).catch(() => {});
  }
  renderAll();
  showToast(`Updated playlist "${pl.name}"`);
}

async function deletePlaylist(id) {
  const idx = state.playlists.findIndex((p) => p.id === id);
  if (idx === -1) return;
  const name = state.playlists[idx].name;
  state.playlists.splice(idx, 1);

  await deleteFromStore(PLAYLIST_STORE, id).catch(() => {});
  if (state.serverMode) {
    await fetch(`/api/playlists/${encodeURIComponent(id)}`, { method: 'DELETE' }).catch(() => {});
  }

  if (state.view === `playlist:${id}`) {
    navigateTo('all');
  } else {
    renderAll();
  }
  showToast(`Deleted playlist "${name}"`);
}

async function addTrackToPlaylist(playlistId, trackId, silent = false) {
  const pl = state.playlists.find((p) => p.id === playlistId);
  if (!pl) return;
  if (!pl.trackIds.includes(trackId)) {
    pl.trackIds.push(trackId);
    pl.updatedAt = new Date().toISOString();
    await putInStore(PLAYLIST_STORE, pl).catch(() => {});
    if (state.serverMode) {
      await fetch(`/api/playlists/${encodeURIComponent(playlistId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ addTrackId: trackId })
      }).catch(() => {});
    }
    if (!silent) showToast(`Added to "${pl.name}"`);
  }
  renderAll();
}

async function removeTrackFromPlaylist(playlistId, trackId) {
  const pl = state.playlists.find((p) => p.id === playlistId);
  if (!pl) return;
  pl.trackIds = pl.trackIds.filter((id) => id !== trackId);
  pl.updatedAt = new Date().toISOString();
  await putInStore(PLAYLIST_STORE, pl).catch(() => {});
  if (state.serverMode) {
    await fetch(`/api/playlists/${encodeURIComponent(playlistId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ removeTrackId: trackId })
    }).catch(() => {});
  }
  renderAll();
  showToast(`Removed from "${pl.name}"`);
}

// Renderers
function setLibraryDrawerOpen(open) {
  state.libraryDrawerOpen = open;
  els.libraryDrawer.classList.toggle('hidden', !open);
  els.libraryDrawerBtn.classList.toggle('active', open);
}

function renderAll() {
  updateGreeting();
  const artistsMap = getArtistsMap();
  const favCount = state.tracks.filter((t) => t.favorite).length;
  els.countAll.textContent = state.tracks.length;
  els.countLiked.textContent = favCount;
  els.countArtists.textContent = artistsMap.size;

  els.navBackBtn.disabled = state.historyIndex <= 0;
  els.navForwardBtn.disabled = state.historyIndex >= state.history.length - 1;

  els.navItems.forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.view === state.view);
  });

  renderDownBarPlaylists();
  renderSidebarLibrary();
  renderMainView();
  renderQueuePanel();
  updatePlayerUI();
}

function renderDownBarPlaylists() {
  els.downBarPlaylists.innerHTML = '';
  state.playlists.forEach((pl) => {
    const viewKey = `playlist:${pl.id}`;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `down-pl-pill${state.view === viewKey ? ' active' : ''}`;
    btn.textContent = `${pl.name} (${pl.trackIds.length})`;
    btn.addEventListener('click', () => navigateTo(viewKey));
    els.downBarPlaylists.appendChild(btn);
  });
}

function renderSidebarLibrary() {
  const favCount = state.tracks.filter((t) => t.favorite).length;
  els.sidebarLibraryList.innerHTML = '';

  const systemEntries = [
    {
      id: 'favorites',
      name: 'Liked Songs',
      sub: `Playlist • ${favCount} song${favCount === 1 ? '' : 's'}`,
      type: 'liked',
      showIn: ['all', 'liked']
    },
    {
      id: 'all',
      name: 'All Music',
      sub: `Library • ${state.tracks.length} song${state.tracks.length === 1 ? '' : 's'}`,
      type: 'logo',
      showIn: ['all']
    },
    {
      id: 'recent',
      name: 'Recently Added',
      sub: 'Smart Playlist',
      type: 'logo',
      showIn: ['all', 'playlists']
    }
  ];

  systemEntries.forEach((entry) => {
    if (!entry.showIn.includes(state.libChip)) return;
    const li = document.createElement('li');
    li.className = `lib-row${state.view === entry.id ? ' active' : ''}`;
    li.innerHTML = `
      <div class="lib-cover ${entry.type === 'liked' ? 'liked-cover' : ''}">
        ${
          entry.type === 'liked'
            ? '<svg viewBox="0 0 24 24"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>'
            : '<img src="/assets/sonic-beat-logo.jpg" alt="" />'
        }
      </div>
      <div class="lib-info">
        <div class="lib-name"></div>
        <div class="lib-sub"></div>
      </div>
    `;
    li.querySelector('.lib-name').textContent = entry.name;
    li.querySelector('.lib-sub').textContent = entry.sub;
    li.addEventListener('click', () => {
      navigateTo(entry.id);
      setLibraryDrawerOpen(false);
    });
    els.sidebarLibraryList.appendChild(li);
  });

  if (state.libChip === 'all' || state.libChip === 'playlists') {
    state.playlists.forEach((pl) => {
      const viewKey = `playlist:${pl.id}`;
      const li = document.createElement('li');
      li.className = `lib-row${state.view === viewKey ? ' active' : ''}`;
      li.innerHTML = `
        <div class="lib-cover playlist-cover">
          <svg viewBox="0 0 24 24"><path d="M15 6H3v2h12V6zm0 4H3v2h12v-2zM3 16h8v-2H3v2zM17 6v8.18c-.31-.11-.65-.18-1-.18-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3V8h3V6h-5z"/></svg>
        </div>
        <div class="lib-info">
          <div class="lib-name"></div>
          <div class="lib-sub"></div>
        </div>
      `;
      li.querySelector('.lib-name').textContent = pl.name;
      li.querySelector('.lib-sub').textContent = `Playlist • ${pl.trackIds.length} song${pl.trackIds.length === 1 ? '' : 's'}`;
      li.addEventListener('click', () => {
        navigateTo(viewKey);
        setLibraryDrawerOpen(false);
      });
      els.sidebarLibraryList.appendChild(li);
    });
  }
}

function renderMainView() {
  const isHome = state.view === 'home';
  const isArtistsDir = state.view === 'artists';

  els.homeSection.classList.toggle('hidden', !isHome);
  els.artistsDirectorySection.classList.toggle('hidden', !isArtistsDir);
  els.collectionHeader.classList.toggle('hidden', isHome || isArtistsDir);
  els.collectionActions.classList.toggle('hidden', isHome || isArtistsDir);
  els.tracksSection.classList.toggle('hidden', isArtistsDir);
  els.tracksHeader.classList.toggle('hidden', !isHome);

  if (isHome) {
    renderHomeCards();
  }

  if (isArtistsDir) {
    renderArtistsDirectory();
    return;
  }

  if (!isHome) {
    renderCollectionBanner();
  }

  renderTracksTable();
}

function renderHomeCards() {
  const favCount = state.tracks.filter((t) => t.favorite).length;
  const quickItems = [
    { view: 'favorites', title: `Liked Songs (${favCount})`, liked: true },
    { view: 'all', title: `All Songs (${state.tracks.length})`, liked: false },
    { view: 'recent', title: 'Recently Added', liked: false }
  ];

  state.playlists.slice(0, 3).forEach((pl) => {
    quickItems.push({ view: `playlist:${pl.id}`, title: pl.name, liked: false });
  });

  els.quickGrid.innerHTML = '';
  quickItems.forEach((item) => {
    const card = document.createElement('div');
    card.className = 'quick-card';
    card.innerHTML = `
      <div class="quick-card-art ${item.liked ? 'liked' : ''}">
        ${
          item.liked
            ? '<svg viewBox="0 0 24 24"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>'
            : '<img src="/assets/sonic-beat-logo.jpg" alt="" />'
        }
      </div>
      <span class="quick-card-title"></span>
      <button class="quick-play-pill" title="Play" type="button">
        <svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>
      </button>
    `;
    card.querySelector('.quick-card-title').textContent = item.title;
    card.addEventListener('click', (e) => {
      if (e.target.closest('.quick-play-pill')) {
        playCollection(item.view);
        return;
      }
      navigateTo(item.view);
    });
    els.quickGrid.appendChild(card);
  });

  // Artists Shelf
  const artists = Array.from(getArtistsMap().entries()).sort((a, b) => b[1].length - a[1].length);
  els.artistsShelfWrap.classList.toggle('hidden', artists.length === 0);
  els.artistsShelf.innerHTML = '';
  artists.slice(0, 6).forEach(([artistName, tracks]) => {
    els.artistsShelf.appendChild(createArtistCard(artistName, tracks));
  });
}

function createArtistCard(artistName, tracks) {
  const card = document.createElement('div');
  card.className = 'media-card';
  card.innerHTML = `
    <div class="media-card-art">
      <img src="/assets/sonic-beat-logo.jpg" alt="" />
      <button class="media-card-play" title="Play artist" type="button">
        <svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>
      </button>
    </div>
    <div class="media-card-title"></div>
    <div class="media-card-sub"></div>
  `;
  card.querySelector('.media-card-title').textContent = artistName;
  card.querySelector('.media-card-sub').textContent = `Artist • ${tracks.length} song${tracks.length === 1 ? '' : 's'}`;
  card.addEventListener('click', (e) => {
    if (e.target.closest('.media-card-play')) {
      playCollection(`artist:${artistName}`);
      return;
    }
    navigateTo(`artist:${artistName}`);
  });
  return card;
}

function renderArtistsDirectory() {
  const artists = Array.from(getArtistsMap().entries()).sort((a, b) => b[1].length - a[1].length);
  els.artistsDirectoryCount.textContent = `${artists.length} artist${artists.length === 1 ? '' : 's'}`;
  els.artistsDirectoryGrid.innerHTML = '';
  artists.forEach(([artistName, tracks]) => {
    els.artistsDirectoryGrid.appendChild(createArtistCard(artistName, tracks));
  });
}

function renderCollectionBanner() {
  const tracks = getTracksForView();
  const totalBytes = tracks.reduce((sum, t) => sum + (Number(t.size) || 0), 0);
  const totalSec = tracks.reduce((sum, t) => sum + (state.durations[t.id] || 0), 0);

  let typeLabel = 'LIBRARY';
  let title = 'All Songs';
  let desc = 'Every song uploaded from your local device.';
  let isCustomPlaylist = false;

  if (state.view === 'favorites') {
    typeLabel = 'LIKED SONGS';
    title = 'Liked Songs';
    desc = 'Your favorite tracks in Sonic Beat.';
  } else if (state.view === 'recent') {
    typeLabel = 'SMART PLAYLIST';
    title = 'Recently Added';
    desc = 'Newest uploads sorted by upload date.';
  } else if (state.view.startsWith('artist:')) {
    typeLabel = 'ARTIST';
    title = state.view.slice('artist:'.length);
    desc = 'Tracks by this artist in your Sonic Beat library.';
  } else if (state.view.startsWith('playlist:')) {
    const pid = state.view.slice('playlist:'.length);
    const pl = state.playlists.find((p) => p.id === pid);
    typeLabel = 'PUBLIC PLAYLIST';
    title = pl ? pl.name : 'Playlist';
    desc = (pl && pl.description) || 'Custom Sonic Beat playlist.';
    isCustomPlaylist = Boolean(pl);
  }

  els.collectionType.textContent = typeLabel;
  els.collectionTitle.textContent = title;
  els.collectionDesc.textContent = desc;
  const durPart = totalSec > 0 ? ` • ${formatTime(totalSec)}` : '';
  els.collectionStats.textContent = `${tracks.length} song${tracks.length === 1 ? '' : 's'}${durPart} • ${formatBytes(totalBytes)}`;

  els.renamePlaylistBtn.classList.toggle('hidden', !isCustomPlaylist);
  els.deletePlaylistBtn.classList.toggle('hidden', !isCustomPlaylist);
}

function renderTracksTable() {
  const visible = getTracksForView();
  const isPlaylistView = state.view.startsWith('playlist:');
  const activePlaylistId = isPlaylistView ? state.view.slice('playlist:'.length) : null;

  els.libraryTitle.textContent = state.search.trim() ? 'Search Results' : 'Your Library Tracks';
  els.librarySubtitle.textContent = `${visible.length} song${visible.length === 1 ? '' : 's'}`;

  if (visible.length === 0) {
    els.emptyState.classList.remove('hidden');
    els.trackListWrap.classList.add('hidden');
    if (state.search.trim()) {
      els.emptyStateTitle.textContent = 'No matching songs';
      els.emptyStateDesc.textContent = 'Try another song title or artist name.';
    } else if (isPlaylistView) {
      els.emptyStateTitle.textContent = 'This playlist is empty';
      els.emptyStateDesc.textContent = 'Click the "+" playlist icon on any song in All Songs, or click Upload to add tracks straight to this playlist.';
    } else {
      els.emptyStateTitle.textContent = 'No music uploaded yet';
      els.emptyStateDesc.textContent = 'Click Upload to add songs from your local device.';
    }
    return;
  }

  els.emptyState.classList.add('hidden');
  els.trackListWrap.classList.remove('hidden');
  els.trackList.innerHTML = '';

  visible.forEach((track, idx) => {
    const isCurrent = state.currentTrackId === track.id;
    const li = document.createElement('li');
    li.className = `track-row${isCurrent ? ' active' : ''}`;
    li.innerHTML = `
      <span class="track-index">${isCurrent && state.isPlaying ? '▶' : idx + 1}</span>
      <div class="track-main">
        <img src="/assets/sonic-beat-logo.jpg" alt="" class="track-thumb" />
        <div class="track-info">
          <div class="track-title"></div>
          <button class="track-artist-link" type="button" title="View artist"></button>
        </div>
      </div>
      <span class="col-format"><span class="format-tag"></span></span>
      <span class="col-size"></span>
      <span class="col-duration" data-duration-id="${track.id}"></span>
      <div class="track-actions">
        <button class="icon-btn fav-btn ${track.favorite ? 'active' : ''}" title="Like song" type="button">
          <svg viewBox="0 0 24 24"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>
        </button>
        <button class="icon-btn add-pl-btn" title="Add to playlist" type="button">
          <svg viewBox="0 0 24 24"><path d="M14 10H2v2h12v-2zm0-4H2v2h12V6zm4 8v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zM2 16h8v-2H2v2z"/></svg>
        </button>
        <button class="icon-btn download-btn" title="Download song" type="button">
          <svg viewBox="0 0 24 24"><path d="M5 20h14v-2H5v2zM19 9h-4V3H9v6H5l7 7 7-7z"/></svg>
        </button>
        <button class="icon-btn edit-btn" title="Edit title / artist" type="button">
          <svg viewBox="0 0 24 24"><path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a1.003 1.003 0 0 0 0-1.42l-2.34-2.34a1.003 1.003 0 0 0-1.42 0l-1.83 1.83 3.75 3.75 1.84-1.82z"/></svg>
        </button>
        <button class="icon-btn delete-btn" title="${isPlaylistView ? 'Remove from playlist' : 'Delete song'}" type="button">
          <svg viewBox="0 0 24 24"><path d="${isPlaylistView ? 'M19 13H5v-2h14v2z' : 'M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z'}"/></svg>
        </button>
      </div>
    `;

    li.querySelector('.track-title').textContent = track.title;
    const artistBtn = li.querySelector('.track-artist-link');
    artistBtn.textContent = track.artist || 'Local Device';
    artistBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      navigateTo(`artist:${(track.artist || 'Local Device').trim()}`);
    });

    li.querySelector('.format-tag').textContent = formatExtension(track);
    li.querySelector('.col-size').textContent = formatBytes(track.size);
    li.querySelector('.col-duration').textContent = state.durations[track.id]
      ? formatTime(state.durations[track.id])
      : '--:--';

    li.addEventListener('click', (e) => {
      if (e.target.closest('button')) return;
      state.playQueueIds = visible.map((t) => t.id);
      playTrackById(track.id);
    });

    li.querySelector('.fav-btn').addEventListener('click', () => toggleFavorite(track.id));
    li.querySelector('.add-pl-btn').addEventListener('click', () => openAddToPlaylistModal(track.id));
    li.querySelector('.download-btn').addEventListener('click', () => downloadTrack(track));
    li.querySelector('.edit-btn').addEventListener('click', () => openEditTrackModal(track.id));
    li.querySelector('.delete-btn').addEventListener('click', () => {
      if (activePlaylistId) {
        removeTrackFromPlaylist(activePlaylistId, track.id);
      } else {
        deleteTrack(track.id);
      }
    });

    els.trackList.appendChild(li);
  });
}

function renderQueuePanel() {
  els.appShell.classList.toggle('queue-open', state.queueOpen);
  els.queuePanel.classList.toggle('hidden', !state.queueOpen);
  els.queueToggleBtn.classList.toggle('active', state.queueOpen);
  if (!state.queueOpen) return;

  const byId = new Map(state.tracks.map((t) => [t.id, t]));
  const current = state.currentTrackId ? byId.get(state.currentTrackId) : null;

  if (!current) {
    els.queueNowPlaying.textContent = 'Nothing playing';
  } else {
    els.queueNowPlaying.innerHTML = '';
    const item = createQueueItem(current, true);
    els.queueNowPlaying.replaceWith(item);
    item.id = 'queueNowPlaying';
    els.queueNowPlaying = item;
  }

  const queueIds = state.playQueueIds.length ? state.playQueueIds : state.tracks.map((t) => t.id);
  const currentPos = queueIds.indexOf(state.currentTrackId);
  const upNextIds = currentPos === -1 ? queueIds.slice(0, 25) : queueIds.slice(currentPos + 1, currentPos + 26);

  els.queueUpNext.innerHTML = '';
  if (!upNextIds.length) {
    const empty = document.createElement('li');
    empty.className = 'queue-empty';
    empty.textContent = 'End of queue';
    els.queueUpNext.appendChild(empty);
    return;
  }

  upNextIds.forEach((id) => {
    const tr = byId.get(id);
    if (tr) els.queueUpNext.appendChild(createQueueItem(tr, false));
  });
}

function createQueueItem(track, isCurrent) {
  const li = document.createElement('li');
  li.className = `queue-item${isCurrent ? ' current' : ''}`;
  li.innerHTML = `
    <img src="/assets/sonic-beat-logo.jpg" alt="" />
    <div class="queue-item-meta">
      <div class="queue-item-title"></div>
      <div class="queue-item-artist"></div>
    </div>
  `;
  li.querySelector('.queue-item-title').textContent = track.title;
  li.querySelector('.queue-item-artist').textContent = track.artist;
  li.addEventListener('click', () => playTrackById(track.id));
  return li;
}

// Player Logic
function getCurrentTrack() {
  return state.tracks.find((t) => t.id === state.currentTrackId) || null;
}

function updatePlayerUI() {
  const track = getCurrentTrack();
  if (!track) {
    els.playerTitle.textContent = 'Select or upload a track';
    els.playerArtistBtn.textContent = 'SONIC BEAT';
    els.playerFavBtn.disabled = true;
    els.playerAddPlaylistBtn.disabled = true;
    els.playerDownloadBtn.disabled = true;
    els.playerFavBtn.classList.remove('active');
    els.playerArtWrap.classList.remove('spinning');
    els.liveDot.classList.remove('playing');
    els.playIcon.classList.remove('hidden');
    els.pauseIcon.classList.add('hidden');
    return;
  }

  els.playerTitle.textContent = track.title;
  els.playerArtistBtn.textContent = track.artist || 'Local Device';
  els.playerFavBtn.disabled = false;
  els.playerAddPlaylistBtn.disabled = false;
  els.playerDownloadBtn.disabled = false;
  els.playerFavBtn.classList.toggle('active', Boolean(track.favorite));
  els.playerArtWrap.classList.toggle('spinning', state.isPlaying);
  els.liveDot.classList.toggle('playing', state.isPlaying);
  els.playIcon.classList.toggle('hidden', state.isPlaying);
  els.pauseIcon.classList.toggle('hidden', !state.isPlaying);
}

async function playTrackById(id) {
  const track = state.tracks.find((t) => t.id === id);
  if (!track) return;

  if (!state.playQueueIds.includes(id)) {
    state.playQueueIds = getTracksForView().map((t) => t.id);
    if (!state.playQueueIds.includes(id)) {
      state.playQueueIds = state.tracks.map((t) => t.id);
    }
  }

  initVisualizer();
  if (audioCtx && audioCtx.state === 'suspended') {
    await audioCtx.resume();
  }

  state.currentTrackId = id;
  els.audio.src = track.url;

  try {
    await els.audio.play();
    state.isPlaying = true;
    mirrorTrackLocally(track);
  } catch {
    const localUrl = await getLocalBackupBlobUrl(track.id);
    if (localUrl && els.audio.src !== localUrl) {
      els.audio.src = localUrl;
      try {
        await els.audio.play();
        state.isPlaying = true;
      } catch {
        state.isPlaying = false;
      }
    } else {
      state.isPlaying = false;
    }
  }
  renderAll();
}

function playCollection(viewKey) {
  const tracks = getTracksForView(viewKey);
  if (!tracks.length) {
    showToast('No songs in this collection yet.', true);
    return;
  }
  state.playQueueIds = tracks.map((t) => t.id);
  const startTrack = state.shuffle
    ? tracks[Math.floor(Math.random() * tracks.length)]
    : tracks[0];
  playTrackById(startTrack.id);
}

async function togglePlayPause() {
  if (!state.currentTrackId) {
    const list = getTracksForView();
    if (list.length > 0) {
      state.playQueueIds = list.map((t) => t.id);
      await playTrackById(list[0].id);
    } else {
      openDevicePicker();
    }
    return;
  }

  initVisualizer();
  if (audioCtx && audioCtx.state === 'suspended') {
    await audioCtx.resume();
  }

  if (els.audio.paused) {
    await els.audio.play();
    state.isPlaying = true;
  } else {
    els.audio.pause();
    state.isPlaying = false;
  }
  renderAll();
}

function getActiveQueue() {
  const valid = state.playQueueIds.filter((id) => state.tracks.some((t) => t.id === id));
  return valid.length ? valid : state.tracks.map((t) => t.id);
}

function playNext() {
  const queue = getActiveQueue();
  if (!queue.length) return;
  if (state.shuffle && queue.length > 1) {
    let nextId;
    do {
      nextId = queue[Math.floor(Math.random() * queue.length)];
    } while (nextId === state.currentTrackId);
    playTrackById(nextId);
    return;
  }
  const pos = queue.indexOf(state.currentTrackId);
  const nextPos = (pos + 1) % queue.length;
  playTrackById(queue[nextPos]);
}

function playPrev() {
  const queue = getActiveQueue();
  if (!queue.length) return;
  if (els.audio.currentTime > 3) {
    els.audio.currentTime = 0;
    return;
  }
  const pos = queue.indexOf(state.currentTrackId);
  const prevPos = (pos - 1 + queue.length) % queue.length;
  playTrackById(queue[prevPos]);
}

async function toggleFavorite(id) {
  const track = state.tracks.find((t) => t.id === id);
  if (!track) return;
  const nextFav = !track.favorite;
  track.favorite = nextFav;

  try {
    const db = await openLocalDB();
    const tx = db.transaction(TRACK_STORE, 'readwrite');
    const store = tx.objectStore(TRACK_STORE);
    const req = store.get(id);
    req.onsuccess = () => {
      if (req.result) {
        req.result.favorite = nextFav;
        store.put(req.result);
      }
    };
  } catch {
    // ignore
  }

  if (state.serverMode) {
    fetch(`/api/tracks/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ favorite: nextFav })
    }).catch(() => {});
  }

  renderAll();
}

async function updateTrackDetails(id, title, artist) {
  const track = state.tracks.find((t) => t.id === id);
  if (!track) return;
  track.title = title.trim();
  track.artist = artist.trim();

  try {
    const db = await openLocalDB();
    const tx = db.transaction(TRACK_STORE, 'readwrite');
    const store = tx.objectStore(TRACK_STORE);
    const req = store.get(id);
    req.onsuccess = () => {
      if (req.result) {
        req.result.title = track.title;
        req.result.artist = track.artist;
        store.put(req.result);
      }
    };
  } catch {
    // ignore
  }

  if (state.serverMode) {
    await fetch(`/api/tracks/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: track.title, artist: track.artist })
    }).catch(() => {});
  }

  renderAll();
  showToast('Updated song details.');
}

async function deleteTrack(id) {
  const idx = state.tracks.findIndex((t) => t.id === id);
  if (idx === -1) return;

  if (state.serverMode) {
    try {
      const res = await fetch(`/api/tracks/${encodeURIComponent(id)}`, { method: 'DELETE' });
      if (!res.ok && res.status !== 404) {
        showToast('Could not delete track.', true);
        return;
      }
    } catch {
      // allow offline delete
    }
  }

  await deleteFromStore(TRACK_STORE, id).catch(() => {});
  revokeBlobUrl(id);

  state.tracks.splice(idx, 1);
  state.playQueueIds = state.playQueueIds.filter((tid) => tid !== id);
  for (const pl of state.playlists) {
    if (pl.trackIds.includes(id)) {
      pl.trackIds = pl.trackIds.filter((tid) => tid !== id);
      putInStore(PLAYLIST_STORE, pl).catch(() => {});
    }
  }

  if (state.currentTrackId === id) {
    els.audio.pause();
    els.audio.src = '';
    state.currentTrackId = null;
    state.isPlaying = false;
  }

  renderAll();
  showToast('Song removed from library.');
}

// Modals
function openPlaylistModal(mode = 'create', playlistId = null) {
  state.modalState.playlistMode = mode;
  state.modalState.editingPlaylistId = playlistId;
  if (mode === 'rename' && playlistId) {
    const pl = state.playlists.find((p) => p.id === playlistId);
    els.playlistModalTitle.textContent = 'Rename Playlist';
    els.playlistNameInput.value = pl ? pl.name : '';
    els.playlistDescInput.value = pl ? pl.description || '' : '';
  } else {
    els.playlistModalTitle.textContent = 'Create Playlist';
    els.playlistNameInput.value = '';
    els.playlistDescInput.value = '';
  }
  els.playlistModal.classList.remove('hidden');
  els.playlistNameInput.focus();
}

function closePlaylistModal() {
  els.playlistModal.classList.add('hidden');
}

function openAddToPlaylistModal(trackId) {
  const track = state.tracks.find((t) => t.id === trackId);
  if (!track) return;
  state.modalState.pickerTrackId = trackId;
  els.addToPlaylistTrackName.textContent = `${track.title} — ${track.artist}`;
  renderPlaylistPicker();
  els.addToPlaylistModal.classList.remove('hidden');
}

function renderPlaylistPicker() {
  const trackId = state.modalState.pickerTrackId;
  els.playlistPickerList.innerHTML = '';

  if (!state.playlists.length) {
    const empty = document.createElement('li');
    empty.className = 'queue-empty';
    empty.textContent = 'No playlists yet. Click "+ New Playlist" below to create one.';
    els.playlistPickerList.appendChild(empty);
    return;
  }

  state.playlists.forEach((pl) => {
    const included = pl.trackIds.includes(trackId);
    const li = document.createElement('li');
    li.className = `playlist-picker-item${included ? ' selected' : ''}`;
    li.innerHTML = `
      <span></span>
      <span>${included ? '✓ Added' : '+ Add'}</span>
    `;
    li.firstElementChild.textContent = `${pl.name} (${pl.trackIds.length})`;
    li.addEventListener('click', async () => {
      if (included) {
        await removeTrackFromPlaylist(pl.id, trackId);
      } else {
        await addTrackToPlaylist(pl.id, trackId);
      }
      renderPlaylistPicker();
    });
    els.playlistPickerList.appendChild(li);
  });
}

function closeAddToPlaylistModal() {
  els.addToPlaylistModal.classList.add('hidden');
}

function openEditTrackModal(trackId) {
  const track = state.tracks.find((t) => t.id === trackId);
  if (!track) return;
  state.modalState.editingTrackId = trackId;
  els.editTrackTitleInput.value = track.title;
  els.editTrackArtistInput.value = track.artist || 'Local Device';
  els.editTrackModal.classList.remove('hidden');
  els.editTrackTitleInput.focus();
}

function closeEditTrackModal() {
  els.editTrackModal.classList.add('hidden');
}

// Duplicate Analyzer Modal
function closeDuplicatesModal() {
  els.duplicatesModal.classList.add('hidden');
}

async function openDuplicateAnalyzer() {
  els.duplicatesModal.classList.remove('hidden');
  els.duplicatesSummaryText.textContent = `Analyzing ${state.tracks.length} songs in your library...`;
  els.duplicatesList.innerHTML = '<div class="upload-status"><div class="spinner"></div><span>Scanning audio hashes &amp; filenames...</span></div>';
  els.removeExactDuplicatesBtn.classList.add('hidden');
  els.removeSimilarDuplicatesBtn.classList.add('hidden');

  try {
    let analysis;
    if (state.serverMode) {
      const res = await fetch('/api/duplicates/analyze', { method: 'POST' });
      if (!res.ok) throw new Error('Failed to analyze duplicates.');
      analysis = await res.json();
    } else {
      // Offline IndexedDB fallback analyzer
      const byHash = new Map();
      for (const t of state.tracks) {
        const key = t.contentHash || `${t.originalName}-${t.size}`;
        if (!byHash.has(key)) byHash.set(key, []);
        byHash.get(key).push(t);
      }
      const exactGroups = [];
      let exactDuplicateCount = 0;
      let exactReclaimableBytes = 0;
      for (const grp of byHash.values()) {
        if (grp.length < 2) continue;
        const [keep, ...dups] = grp;
        exactDuplicateCount += dups.length;
        exactReclaimableBytes += dups.reduce((s, d) => s + (d.size || 0), 0);
        exactGroups.push({
          matchType: 'exact-audio',
          reason: 'Identical song copy',
          keep,
          duplicates: dups
        });
      }
      analysis = {
        totalAnalyzed: state.tracks.length,
        exactGroups,
        similarGroups: [],
        exactDuplicateCount,
        similarDuplicateCount: 0,
        exactReclaimableBytes,
        reclaimableBytes: exactReclaimableBytes
      };
    }

    renderDuplicateAnalysis(analysis);
  } catch (err) {
    els.duplicatesSummaryText.textContent = err.message || 'Duplicate scan failed.';
    els.duplicatesList.innerHTML = '';
  }
}

function renderDuplicateAnalysis(analysis) {
  const allGroups = [...(analysis.exactGroups || []), ...(analysis.similarGroups || [])];
  els.duplicatesList.innerHTML = '';

  if (!allGroups.length) {
    els.duplicatesSummaryText.textContent = `Analyzed ${analysis.totalAnalyzed} songs — zero duplicates found! Your library is clean.`;
    return;
  }

  els.duplicatesSummaryText.textContent =
    `Analyzed ${analysis.totalAnalyzed} songs: found ${analysis.exactDuplicateCount} exact duplicate(s) and ${analysis.similarDuplicateCount} similar-title duplicate(s) (${formatBytes(analysis.reclaimableBytes)} reclaimable).`;

  if (analysis.exactDuplicateCount > 0) {
    els.removeExactDuplicatesBtn.classList.remove('hidden');
    els.removeExactDuplicatesBtn.textContent = `Remove ${analysis.exactDuplicateCount} Exact Duplicate${analysis.exactDuplicateCount > 1 ? 's' : ''}`;
  }
  if (analysis.similarDuplicateCount > 0) {
    els.removeSimilarDuplicatesBtn.classList.remove('hidden');
    els.removeSimilarDuplicatesBtn.textContent = `Remove All (${analysis.exactDuplicateCount + analysis.similarDuplicateCount})`;
  }

  allGroups.forEach((grp) => {
    const card = document.createElement('div');
    card.className = 'dup-group';
    card.innerHTML = `
      <div class="dup-group-head">
        <span></span>
        <span>${grp.duplicates.length} duplicate${grp.duplicates.length > 1 ? 's' : ''}</span>
      </div>
      <div class="dup-row keep">
        <span></span>
        <span class="dup-tag">Keep</span>
      </div>
    `;
    card.querySelector('.dup-group-head').firstElementChild.textContent = grp.reason;
    card.querySelector('.dup-row.keep').firstElementChild.textContent = `${grp.keep.title} (${formatBytes(grp.keep.size)})`;

    grp.duplicates.forEach((dup) => {
      const row = document.createElement('div');
      row.className = 'dup-row remove';
      row.innerHTML = `
        <span></span>
        <span class="dup-tag">Remove</span>
      `;
      row.firstElementChild.textContent = `${dup.originalName || dup.title} (${formatBytes(dup.size)})`;
      card.appendChild(row);
    });

    els.duplicatesList.appendChild(card);
  });
}

async function executeDuplicateRemoval(mode = 'exact') {
  els.removeExactDuplicatesBtn.disabled = true;
  els.removeSimilarDuplicatesBtn.disabled = true;
  els.duplicatesSummaryText.textContent = 'Removing duplicate songs & preserving playlist memberships...';

  try {
    if (state.serverMode) {
      const res = await fetch('/api/duplicates/remove', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode })
      });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload.error || 'Failed to remove duplicates.');

      for (const remId of payload.removedIds || []) {
        await deleteFromStore(TRACK_STORE, remId).catch(() => {});
        revokeBlobUrl(remId);
        if (state.currentTrackId === remId) {
          els.audio.pause();
          els.audio.src = '';
          state.currentTrackId = null;
          state.isPlaying = false;
        }
      }

      state.tracks = payload.tracks || [];
      state.playlists = payload.playlists || state.playlists;
      for (const pl of state.playlists) {
        await putInStore(PLAYLIST_STORE, pl).catch(() => {});
      }

      renderAll();
      closeDuplicatesModal();
      showToast(`Removed ${payload.removedCount} duplicate song${payload.removedCount === 1 ? '' : 's'} (freed ${formatBytes(payload.reclaimedBytes)}).`);
    } else {
      const seen = new Set();
      const toDelete = [];
      for (const t of state.tracks) {
        const key = t.contentHash || `${t.originalName}-${t.size}`;
        if (seen.has(key)) toDelete.push(t);
        else seen.add(key);
      }
      for (const d of toDelete) {
        await deleteFromStore(TRACK_STORE, d.id).catch(() => {});
        revokeBlobUrl(d.id);
      }
      const delIds = new Set(toDelete.map((d) => d.id));
      state.tracks = state.tracks.filter((t) => !delIds.has(t.id));
      renderAll();
      closeDuplicatesModal();
      showToast(`Removed ${toDelete.length} duplicate song${toDelete.length === 1 ? '' : 's'}.`);
    }
  } catch (err) {
    showToast(err.message || 'Failed to remove duplicates.', true);
  } finally {
    els.removeExactDuplicatesBtn.disabled = false;
    els.removeSimilarDuplicatesBtn.disabled = false;
  }
}

// Event Wiring
els.brandHomeBtn.addEventListener('click', () => navigateTo('home'));
els.navBackBtn.addEventListener('click', goBack);
els.navForwardBtn.addEventListener('click', goForward);

els.navItems.forEach((btn) => {
  btn.addEventListener('click', () => navigateTo(btn.dataset.view));
});

els.libraryDrawerBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  setLibraryDrawerOpen(!state.libraryDrawerOpen);
});

els.closeLibraryDrawerBtn.addEventListener('click', () => setLibraryDrawerOpen(false));

document.addEventListener('click', (e) => {
  if (
    state.libraryDrawerOpen &&
    !els.libraryDrawer.contains(e.target) &&
    !els.libraryDrawerBtn.contains(e.target)
  ) {
    setLibraryDrawerOpen(false);
  }
});

els.libChips.forEach((chip) => {
  chip.addEventListener('click', () => {
    els.libChips.forEach((c) => c.classList.remove('active'));
    chip.classList.add('active');
    state.libChip = chip.dataset.libChip;
    renderSidebarLibrary();
  });
});

els.seeAllArtistsBtn.addEventListener('click', () => navigateTo('artists'));

els.uploadBtn.addEventListener('click', openDevicePicker);
els.heroUploadBtn.addEventListener('click', openDevicePicker);
els.emptyUploadBtn.addEventListener('click', openDevicePicker);

els.fileInput.addEventListener('change', (e) => {
  if (e.target.files && e.target.files.length > 0) {
    handleFileUpload(e.target.files);
  }
});

['dragenter', 'dragover'].forEach((evt) => {
  els.dropZone.addEventListener(evt, (e) => {
    e.preventDefault();
    els.dropZone.classList.add('drag-over');
  });
});

['dragleave', 'drop'].forEach((evt) => {
  els.dropZone.addEventListener(evt, (e) => {
    e.preventDefault();
    els.dropZone.classList.remove('drag-over');
  });
});

els.dropZone.addEventListener('drop', (e) => {
  if (e.dataTransfer && e.dataTransfer.files.length) {
    handleFileUpload(e.dataTransfer.files);
  }
});

els.searchInput.addEventListener('input', (e) => {
  state.search = e.target.value;
  renderTracksTable();
});

els.collectionPlayBtn.addEventListener('click', () => playCollection(state.view));
els.collectionShuffleBtn.addEventListener('click', () => {
  state.shuffle = true;
  els.shuffleBtn.classList.add('active');
  playCollection(state.view);
});
els.downloadCollectionBtn.addEventListener('click', downloadCurrentCollection);

els.renamePlaylistBtn.addEventListener('click', () => {
  if (state.view.startsWith('playlist:')) {
    openPlaylistModal('rename', state.view.slice('playlist:'.length));
  }
});

els.deletePlaylistBtn.addEventListener('click', () => {
  if (state.view.startsWith('playlist:')) {
    deletePlaylist(state.view.slice('playlist:'.length));
  }
});

// Playlist Modals
els.createPlaylistBtn.addEventListener('click', () => openPlaylistModal('create'));
els.heroNewPlaylistBtn.addEventListener('click', () => openPlaylistModal('create'));
els.drawerCreatePlaylistBtn.addEventListener('click', () => {
  setLibraryDrawerOpen(false);
  openPlaylistModal('create');
});
els.closePlaylistModalBtn.addEventListener('click', closePlaylistModal);
els.cancelPlaylistModalBtn.addEventListener('click', closePlaylistModal);

els.playlistForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const name = els.playlistNameInput.value.trim();
  const desc = els.playlistDescInput.value.trim();
  if (!name) return;

  if (state.modalState.playlistMode === 'rename' && state.modalState.editingPlaylistId) {
    await renamePlaylist(state.modalState.editingPlaylistId, name, desc);
  } else {
    const created = await createPlaylist(name, desc);
    if (state.modalState.pickerTrackId && !els.addToPlaylistModal.classList.contains('hidden')) {
      await addTrackToPlaylist(created.id, state.modalState.pickerTrackId);
      renderPlaylistPicker();
    } else {
      navigateTo(`playlist:${created.id}`);
    }
  }
  closePlaylistModal();
});

els.closeAddToPlaylistBtn.addEventListener('click', closeAddToPlaylistModal);
els.doneAddToPlaylistBtn.addEventListener('click', closeAddToPlaylistModal);
els.quickCreateFromPickerBtn.addEventListener('click', () => openPlaylistModal('create'));

els.closeEditTrackBtn.addEventListener('click', closeEditTrackModal);
els.cancelEditTrackBtn.addEventListener('click', closeEditTrackModal);

els.analyzeDuplicatesBtn.addEventListener('click', openDuplicateAnalyzer);
els.collectionDedupeBtn.addEventListener('click', openDuplicateAnalyzer);
els.closeDuplicatesModalBtn.addEventListener('click', closeDuplicatesModal);
els.cancelDuplicatesBtn.addEventListener('click', closeDuplicatesModal);
els.removeExactDuplicatesBtn.addEventListener('click', () => executeDuplicateRemoval('exact'));
els.removeSimilarDuplicatesBtn.addEventListener('click', () => executeDuplicateRemoval('all'));
els.editTrackForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const title = els.editTrackTitleInput.value.trim();
  const artist = els.editTrackArtistInput.value.trim();
  if (!title || !artist || !state.modalState.editingTrackId) return;
  await updateTrackDetails(state.modalState.editingTrackId, title, artist);
  closeEditTrackModal();
});

// Queue toggle
els.queueToggleBtn.addEventListener('click', () => {
  state.queueOpen = !state.queueOpen;
  renderQueuePanel();
});
els.closeQueueBtn.addEventListener('click', () => {
  state.queueOpen = false;
  renderQueuePanel();
});

// Player Controls
els.playPauseBtn.addEventListener('click', togglePlayPause);
els.nextBtn.addEventListener('click', playNext);
els.prevBtn.addEventListener('click', playPrev);

els.playerArtistBtn.addEventListener('click', () => {
  const current = getCurrentTrack();
  if (current) navigateTo(`artist:${(current.artist || 'Local Device').trim()}`);
});
els.playerFavBtn.addEventListener('click', () => {
  if (state.currentTrackId) toggleFavorite(state.currentTrackId);
});
els.playerAddPlaylistBtn.addEventListener('click', () => {
  if (state.currentTrackId) openAddToPlaylistModal(state.currentTrackId);
});
els.playerDownloadBtn.addEventListener('click', () => {
  const current = getCurrentTrack();
  if (current) downloadTrack(current);
});

els.shuffleBtn.addEventListener('click', () => {
  state.shuffle = !state.shuffle;
  els.shuffleBtn.classList.toggle('active', state.shuffle);
});

els.repeatBtn.addEventListener('click', () => {
  const order = ['off', 'all', 'one'];
  const next = order[(order.indexOf(state.repeat) + 1) % order.length];
  state.repeat = next;
  els.repeatBtn.classList.toggle('active', next !== 'off');
  els.repeatBtn.title = `Repeat: ${next.toUpperCase()}`;
  showToast(`Repeat mode: ${next.toUpperCase()}`);
});

els.audio.addEventListener('error', async () => {
  if (!state.currentTrackId) return;
  const localUrl = await getLocalBackupBlobUrl(state.currentTrackId);
  if (localUrl && els.audio.src !== localUrl) {
    els.audio.src = localUrl;
    if (state.isPlaying) {
      els.audio.play().catch(() => {});
    }
  }
});

els.audio.addEventListener('timeupdate', () => {
  if (!Number.isFinite(els.audio.duration) || els.audio.duration === 0) return;
  const pct = (els.audio.currentTime / els.audio.duration) * 100;
  els.seekBar.value = pct;
  els.currentTime.textContent = formatTime(els.audio.currentTime);
  els.totalDuration.textContent = formatTime(els.audio.duration);
});

els.audio.addEventListener('ended', () => {
  if (state.repeat === 'one') {
    els.audio.currentTime = 0;
    els.audio.play();
    return;
  }
  const queue = getActiveQueue();
  const pos = queue.indexOf(state.currentTrackId);
  if (state.repeat === 'all' || pos < queue.length - 1 || state.shuffle) {
    playNext();
  } else {
    state.isPlaying = false;
    renderAll();
  }
});

els.seekBar.addEventListener('input', () => {
  if (!Number.isFinite(els.audio.duration)) return;
  els.audio.currentTime = (Number(els.seekBar.value) / 100) * els.audio.duration;
});

els.audio.volume = Number(els.volumeBar.value);

els.volumeBar.addEventListener('input', () => {
  els.audio.volume = Number(els.volumeBar.value);
  els.audio.muted = els.audio.volume === 0;
  els.volHighIcon.classList.toggle('hidden', els.audio.muted);
  els.volMuteIcon.classList.toggle('hidden', !els.audio.muted);
});

els.muteBtn.addEventListener('click', () => {
  els.audio.muted = !els.audio.muted;
  els.volHighIcon.classList.toggle('hidden', els.audio.muted);
  els.volMuteIcon.classList.toggle('hidden', !els.audio.muted);
});

// Background Music Beat Animation & Optional Synth Beat Audio
let beatRafId = null;
let beatParticles = [];
let beatAudioCtx = null;
let beatIntervalId = null;
let beatStep = 0;

function startAuthBeatAnimation() {
  const canvas = els.authBeatCanvas;
  if (!canvas || beatRafId) return;
  const ctx = canvas.getContext('2d');

  function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    if (!beatParticles.length) {
      beatParticles = Array.from({ length: 36 }, () => ({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        r: 1.2 + Math.random() * 2.5,
        speed: 0.35 + Math.random() * 0.9,
        alpha: 0.2 + Math.random() * 0.55
      }));
    }
  }
  resize();
  window.addEventListener('resize', resize);

  const renderBeatFrame = (now) => {
    if (els.authScreen.classList.contains('hidden')) {
      beatRafId = null;
      window.removeEventListener('resize', resize);
      return;
    }

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // 120 BPM rhythmic beat phase (every 500ms)
    const beatCycle = (now % 500) / 500;
    const kickPulse = Math.pow(1 - beatCycle, 2.4);

    // Subtle pulsing gold radial glow centered behind the card
    const glow = ctx.createRadialGradient(w * 0.5, h * 0.45, 20, w * 0.5, h * 0.45, Math.max(w, h) * 0.55);
    glow.addColorStop(0, `rgba(245, 197, 66, ${0.09 + kickPulse * 0.1})`);
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    // Floating gold beat particles
    for (const p of beatParticles) {
      p.y -= p.speed + kickPulse * 1.4;
      if (p.y < -10) {
        p.y = h + 10;
        p.x = Math.random() * w;
      }
      ctx.fillStyle = `rgba(255, 224, 130, ${p.alpha * (0.5 + kickPulse * 0.5)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * (1 + kickPulse * 0.35), 0, Math.PI * 2);
      ctx.fill();
    }

    // Bottom full-width rhythmic music equalizer bars
    const barCount = Math.min(64, Math.max(28, Math.floor(w / 22)));
    const gap = 6;
    const barW = (w - gap * (barCount + 1)) / barCount;
    for (let i = 0; i < barCount; i++) {
      const wave1 = Math.sin(now * 0.005 + i * 0.32) * 0.5 + 0.5;
      const wave2 = Math.cos(now * 0.008 - i * 0.21) * 0.5 + 0.5;
      const amp = (0.18 + wave1 * 0.45 + wave2 * 0.25) * (0.55 + kickPulse * 0.65);
      const barH = Math.max(8, amp * Math.min(180, h * 0.24));
      const x = gap + i * (barW + gap);
      const y = h - barH;

      const grad = ctx.createLinearGradient(0, y, 0, h);
      grad.addColorStop(0, 'rgba(255, 224, 130, 0.48)');
      grad.addColorStop(0.5, 'rgba(245, 197, 66, 0.28)');
      grad.addColorStop(1, 'rgba(201, 142, 27, 0.08)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(x, y, barW, barH, 4);
      ctx.fill();
    }

    // Sweeping golden beat waveform ribbon
    ctx.beginPath();
    ctx.lineWidth = 2;
    ctx.strokeStyle = `rgba(245, 197, 66, ${0.22 + kickPulse * 0.25})`;
    for (let x = 0; x <= w; x += 14) {
      const yOffset =
        Math.sin(x * 0.012 + now * 0.004) * (24 + kickPulse * 28) +
        Math.cos(x * 0.025 - now * 0.006) * 12;
      const y = h * 0.78 + yOffset;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    beatRafId = requestAnimationFrame(renderBeatFrame);
  };

  beatRafId = requestAnimationFrame(renderBeatFrame);
}

function stopAuthBeatAnimation() {
  if (beatRafId) {
    cancelAnimationFrame(beatRafId);
    beatRafId = null;
  }
}

function triggerSynthBeatStep() {
  if (!beatAudioCtx) return;
  const now = beatAudioCtx.currentTime;

  // Soft warm kick every 2 steps (120 BPM quarter notes)
  if (beatStep % 2 === 0) {
    const osc = beatAudioCtx.createOscillator();
    const gain = beatAudioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(115, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.14);
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(beatAudioCtx.destination);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  // Soft studio pluck chord on step 0 and 4
  if (beatStep % 4 === 0) {
    const notes = beatStep % 8 === 0 ? [220, 261.63, 329.63] : [196, 246.94, 293.66];
    notes.forEach((freq) => {
      const osc = beatAudioCtx.createOscillator();
      const gain = beatAudioCtx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.045, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
      osc.connect(gain);
      gain.connect(beatAudioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.45);
    });
  }

  beatStep = (beatStep + 1) % 8;
}

function stopBeatSound() {
  if (beatIntervalId) {
    clearInterval(beatIntervalId);
    beatIntervalId = null;
  }
  if (beatAudioCtx) {
    beatAudioCtx.close().catch(() => {});
    beatAudioCtx = null;
  }
  els.beatSoundToggle.classList.remove('active');
  els.beatSoundLabel.textContent = 'Beat Sound: Off';
}

async function toggleBeatSound() {
  if (beatIntervalId) {
    stopBeatSound();
    return;
  }
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) return;

  beatAudioCtx = new AudioContext();
  if (beatAudioCtx.state === 'suspended') {
    await beatAudioCtx.resume();
  }
  beatStep = 0;
  triggerSynthBeatStep();
  beatIntervalId = setInterval(triggerSynthBeatStep, 250);
  els.beatSoundToggle.classList.add('active');
  els.beatSoundLabel.textContent = 'Beat Sound: On';
}

function setAuthTab(tab) {
  const isLogin = tab === 'login';
  els.showLoginTabBtn.classList.toggle('active', isLogin);
  els.showSignupTabBtn.classList.toggle('active', !isLogin);
  els.showLoginTabBtn.setAttribute('aria-selected', String(isLogin));
  els.showSignupTabBtn.setAttribute('aria-selected', String(!isLogin));
  els.loginForm.classList.toggle('hidden', !isLogin);
  els.signupForm.classList.toggle('hidden', isLogin);
  els.authError.classList.add('hidden');
  els.authError.textContent = '';
}

function showAuthError(message) {
  els.authError.textContent = message;
  els.authError.classList.remove('hidden');
}

function showAuthScreen() {
  state.currentUser = null;
  els.appShell.classList.add('hidden');
  els.authCard.classList.remove('hidden');
  els.authFormsBody.classList.remove('hidden');
  els.authScreen.classList.remove('hidden');
  els.userBadgePill.classList.add('hidden');
  els.logoutBtn.classList.add('hidden');
  startAuthBeatAnimation();
}

function enterStudio(user) {
  state.currentUser = user;
  stopBeatSound();
  stopAuthBeatAnimation();
  els.authScreen.classList.add('hidden');
  els.appShell.classList.remove('hidden');

  if (user) {
    els.userBadgeText.textContent = `${user.name} • ${user.favoriteGenre || 'Studio'}`;
    els.userBadgePill.classList.remove('hidden');
    els.logoutBtn.classList.remove('hidden');
  }

  updateGreeting();
  if (!state.libraryLoaded) {
    state.libraryLoaded = true;
    fetchLibrary();
  } else {
    renderAll();
  }
}

function getOfflineUsers() {
  try {
    return JSON.parse(localStorage.getItem('sonic_beat_offline_users') || '[]');
  } catch {
    return [];
  }
}

function saveOfflineUsers(users) {
  localStorage.setItem('sonic_beat_offline_users', JSON.stringify(users));
}

async function handleLoginSubmit(e) {
  e.preventDefault();
  els.authError.classList.add('hidden');
  const email = els.loginEmailInput.value.trim().toLowerCase();
  const password = els.loginPasswordInput.value;

  if (!isAndroidBundledLocal) {
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });
      const payload = await res.json();
      if (!res.ok) {
        showAuthError(payload.error || 'Login failed.');
        return;
      }
      enterStudio(payload.user);
      showToast(`Welcome back, ${payload.user.name}!`);
      return;
    } catch {
      // Fall back to offline user profile
    }
  }

  const users = getOfflineUsers();
  const found = users.find((u) => u.email === email && u.password === password);
  if (!found) {
    showAuthError('Invalid email or password.');
    return;
  }
  localStorage.setItem('sonic_beat_offline_session', JSON.stringify(found));
  enterStudio(found);
  showToast(`Welcome back, ${found.name}!`);
}

async function handleSignupSubmit(e) {
  e.preventDefault();
  els.authError.classList.add('hidden');
  const name = els.signupNameInput.value.trim();
  const email = els.signupEmailInput.value.trim().toLowerCase();
  const favoriteGenre = els.signupGenreSelect.value;
  const password = els.signupPasswordInput.value;

  if (!isAndroidBundledLocal) {
    try {
      const res = await fetch('/api/auth/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password, favoriteGenre })
      });
      const payload = await res.json();
      if (!res.ok) {
        showAuthError(payload.error || 'Sign up failed.');
        return;
      }
      enterStudio(payload.user);
      showToast(`Welcome to Sonic Beat, ${payload.user.name}!`);
      return;
    } catch {
      // Fall back to offline user registration
    }
  }

  const users = getOfflineUsers();
  if (users.some((u) => u.email === email)) {
    showAuthError('Account already exists. Please log in.');
    return;
  }
  const created = { id: generateId(), name, email, favoriteGenre, password };
  users.push(created);
  saveOfflineUsers(users);
  localStorage.setItem('sonic_beat_offline_session', JSON.stringify(created));
  enterStudio(created);
  showToast(`Welcome to Sonic Beat, ${created.name}!`);
}

async function handleLogout() {
  if (!els.audio.paused) {
    els.audio.pause();
    state.isPlaying = false;
  }
  if (!isAndroidBundledLocal) {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // Ignore network errors during logout
    }
  }
  localStorage.removeItem('sonic_beat_offline_session');
  showAuthScreen();
  setAuthTab('login');
}

async function checkSessionAndBoot() {
  startAuthBeatAnimation();
  let sessionUser = null;

  if (!isAndroidBundledLocal) {
    try {
      const res = await fetch('/api/auth/me');
      if (res.ok) {
        const data = await res.json();
        sessionUser = data.user || null;
      }
    } catch {
      sessionUser = null;
    }
  }

  if (!sessionUser) {
    try {
      sessionUser = JSON.parse(localStorage.getItem('sonic_beat_offline_session') || 'null');
    } catch {
      sessionUser = null;
    }
  }

  if (sessionUser) {
    // Brief logo + beat splash inside the card before entering the studio for remembered users
    els.authFormsBody.classList.add('hidden');
    setTimeout(() => {
      enterStudio(sessionUser);
    }, 1150);
  } else {
    showAuthScreen();
  }
}

function shouldUseMobileLayout() {
  if (isAndroidApp) return true;
  if (window.innerWidth <= 900) return true;
  const coarsePointer = Boolean(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
  const minScreen = Math.min(
    (window.screen && window.screen.width) || 9999,
    (window.screen && window.screen.height) || 9999
  );
  if (coarsePointer && minScreen <= 600) return true;
  if (/Android|iPhone|iPod|webOS|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent)) {
    return minScreen <= 600 || window.innerWidth <= 1024;
  }
  return false;
}

function syncMobileLayoutMode() {
  document.body.classList.toggle('mobile-mode', shouldUseMobileLayout());
}

function setupApkAndAndroidControls() {
  syncMobileLayoutMode();
  window.addEventListener('resize', syncMobileLayoutMode);
  window.addEventListener('orientationchange', syncMobileLayoutMode);

  if (isAndroidApp) {
    document.body.classList.add('is-android-app');
    if (els.authApkLabel) {
      els.authApkLabel.textContent = isAndroidBundledLocal
        ? 'Running in Offline Device Mode'
        : 'Connected to Sonic Beat Server';
    }
    if (els.authConnectServerBtn) {
      els.authConnectServerBtn.classList.remove('hidden');
      els.authConnectServerBtn.addEventListener('click', () => {
        if (typeof androidBridge.openServerSettings === 'function') {
          androidBridge.openServerSettings();
        }
      });
    }
    if (els.storageModePill) {
      els.storageModePill.title = 'Tap to configure Sonic Beat server URL';
      els.storageModePill.addEventListener('click', () => {
        if (typeof androidBridge.openServerSettings === 'function') {
          androidBridge.openServerSettings();
        }
      });
    }
  }

  const apkButtons = [els.authDownloadApkBtn, els.topbarDownloadApkBtn, els.heroDownloadApkBtn].filter(Boolean);
  apkButtons.forEach((btn) => {
    btn.addEventListener('click', (e) => {
      if (isAndroidApp) {
        e.preventDefault();
        showToast('Sonic Beat Android app is already installed.');
        return;
      }
      if (window.location.protocol === 'file:') {
        e.preventDefault();
        showToast('Start the Sonic Beat server to download SonicBeat.apk.', true);
        return;
      }
      showToast('Downloading SonicBeat.apk — tap Open when complete to install on mobile.');
    });
  });

  window.__handleAndroidBack = () => {
    if (!els.playlistModal.classList.contains('hidden')) {
      closePlaylistModal();
      return 'HANDLED';
    }
    if (!els.addToPlaylistModal.classList.contains('hidden')) {
      closeAddToPlaylistModal();
      return 'HANDLED';
    }
    if (!els.editTrackModal.classList.contains('hidden')) {
      closeEditTrackModal();
      return 'HANDLED';
    }
    if (!els.duplicatesModal.classList.contains('hidden')) {
      closeDuplicatesModal();
      return 'HANDLED';
    }
    if (state.libraryDrawerOpen) {
      setLibraryDrawerOpen(false);
      return 'HANDLED';
    }
    if (state.queueOpen) {
      state.queueOpen = false;
      renderQueuePanel();
      return 'HANDLED';
    }
    if (state.historyIndex > 0) {
      goBack();
      return 'HANDLED';
    }
    return state.isPlaying ? 'BACKGROUND' : 'EXIT';
  };
}

document.addEventListener('keydown', (e) => {
  if (!state.currentUser) return;
  if (e.key === 'Escape' && state.libraryDrawerOpen) {
    setLibraryDrawerOpen(false);
    return;
  }
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
  if (e.code === 'Space') {
    e.preventDefault();
    togglePlayPause();
  } else if (e.code === 'ArrowRight') {
    els.audio.currentTime = Math.min(els.audio.duration || 0, els.audio.currentTime + 5);
  } else if (e.code === 'ArrowLeft') {
    els.audio.currentTime = Math.max(0, els.audio.currentTime - 5);
  }
});

els.beatSoundToggle.addEventListener('click', toggleBeatSound);
els.showLoginTabBtn.addEventListener('click', () => setAuthTab('login'));
els.showSignupTabBtn.addEventListener('click', () => setAuthTab('signup'));
els.loginForm.addEventListener('submit', handleLoginSubmit);
els.signupForm.addEventListener('submit', handleSignupSubmit);
els.logoutBtn.addEventListener('click', handleLogout);

setupApkAndAndroidControls();
drawVisualizer();
checkSessionAndBoot();
