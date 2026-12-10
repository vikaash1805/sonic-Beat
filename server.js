const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = process.env.PORT || 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');
const APK_FILE = path.join(PUBLIC_DIR, 'downloads', 'sonic-beat.apk');
const APK_DOWNLOAD_NAME = 'SonicBeat.apk';
const APK_MIME_TYPE = 'application/vnd.android.package-archive';
const CUSTOM_DATA_DIR = process.env.DATA_DIR || process.env.UPLOADS_DIR || '';
const UPLOADS_DIR = path.resolve(CUSTOM_DATA_DIR || path.join(__dirname, 'uploads'));
const LIBRARY_FILE = path.join(UPLOADS_DIR, 'library.json');
const LIBRARY_TEMP_FILE = path.join(UPLOADS_DIR, 'library.json.tmp');
const LIBRARY_BACKUP_FILE = path.join(UPLOADS_DIR, 'library.backup.json');
const PLAYLISTS_FILE = path.join(UPLOADS_DIR, 'playlists.json');
const PLAYLISTS_TEMP_FILE = path.join(UPLOADS_DIR, 'playlists.json.tmp');
const PLAYLISTS_BACKUP_FILE = path.join(UPLOADS_DIR, 'playlists.backup.json');
const USERS_FILE = path.join(UPLOADS_DIR, 'users.json');
const USERS_TEMP_FILE = path.join(UPLOADS_DIR, 'users.json.tmp');
const USERS_BACKUP_FILE = path.join(UPLOADS_DIR, 'users.backup.json');
const AUTH_SECRET_FILE = path.join(UPLOADS_DIR, '.auth_secret');
const SESSION_COOKIE_NAME = 'sonic_beat_session';
const SESSION_MAX_AGE_SEC = 30 * 24 * 60 * 60;

const AUDIO_MIME_TYPES = {
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.oga': 'audio/ogg',
  '.flac': 'audio/flac',
  '.m4a': 'audio/mp4',
  '.aac': 'audio/aac',
  '.opus': 'audio/opus',
  '.webm': 'audio/webm',
  '.wma': 'audio/x-ms-wma'
};

const STATIC_MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.webp': 'image/webp',
  '.apk': APK_MIME_TYPE
};

const MAX_UPLOAD_BYTES = 200 * 1024 * 1024; // 200 MB per request
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

fs.mkdirSync(UPLOADS_DIR, { recursive: true });
fs.mkdirSync(PUBLIC_DIR, { recursive: true });

// Serialize all library mutations so concurrent uploads/updates never race
let libraryQueue = Promise.resolve();
function withLibraryLock(fn) {
  const run = libraryQueue.then(fn, fn);
  libraryQueue = run.catch(() => {});
  return run;
}

function tryReadJsonArray(filePath) {
  try {
    if (!fs.existsSync(filePath)) return null;
    const raw = fs.readFileSync(filePath, 'utf8');
    if (!raw.trim()) return null;
    const data = JSON.parse(raw);
    return Array.isArray(data) ? data : null;
  } catch {
    return null;
  }
}

function readLibrary() {
  const primary = tryReadJsonArray(LIBRARY_FILE);
  if (primary) return primary;
  const backup = tryReadJsonArray(LIBRARY_BACKUP_FILE);
  if (backup) return backup;
  return [];
}

function writeLibrary(tracks) {
  const json = JSON.stringify(tracks, null, 2);
  fs.writeFileSync(LIBRARY_TEMP_FILE, json, 'utf8');
  fs.renameSync(LIBRARY_TEMP_FILE, LIBRARY_FILE);
  fs.writeFileSync(LIBRARY_BACKUP_FILE, json, 'utf8');
}

function readPlaylists() {
  const primary = tryReadJsonArray(PLAYLISTS_FILE);
  if (primary) return primary;
  const backup = tryReadJsonArray(PLAYLISTS_BACKUP_FILE);
  if (backup) return backup;
  return [];
}

function writePlaylists(playlists) {
  const json = JSON.stringify(playlists, null, 2);
  fs.writeFileSync(PLAYLISTS_TEMP_FILE, json, 'utf8');
  fs.renameSync(PLAYLISTS_TEMP_FILE, PLAYLISTS_FILE);
  fs.writeFileSync(PLAYLISTS_BACKUP_FILE, json, 'utf8');
}

function readUsers() {
  const primary = tryReadJsonArray(USERS_FILE);
  if (primary) return primary;
  const backup = tryReadJsonArray(USERS_BACKUP_FILE);
  if (backup) return backup;
  return [];
}

function writeUsers(users) {
  const json = JSON.stringify(users, null, 2);
  fs.writeFileSync(USERS_TEMP_FILE, json, 'utf8');
  fs.renameSync(USERS_TEMP_FILE, USERS_FILE);
  fs.writeFileSync(USERS_BACKUP_FILE, json, 'utf8');
}

let cachedAuthSecret = null;
function getAuthSecret() {
  if (cachedAuthSecret) return cachedAuthSecret;
  if (process.env.AUTH_SECRET) {
    cachedAuthSecret = process.env.AUTH_SECRET;
    return cachedAuthSecret;
  }
  try {
    if (fs.existsSync(AUTH_SECRET_FILE)) {
      const existing = fs.readFileSync(AUTH_SECRET_FILE, 'utf8').trim();
      if (existing.length >= 32) {
        cachedAuthSecret = existing;
        return cachedAuthSecret;
      }
    }
  } catch {
    // ignore read error
  }
  cachedAuthSecret = crypto.randomBytes(32).toString('hex');
  try {
    fs.writeFileSync(AUTH_SECRET_FILE, cachedAuthSecret, 'utf8');
  } catch {
    // ignore write error
  }
  return cachedAuthSecret;
}

function hashPassword(password, existingSalt = null) {
  const salt = existingSalt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password, storedHash) {
  const parts = String(storedHash || '').split(':');
  if (parts.length !== 2) return false;
  const [salt, hexHash] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(hexHash, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function createSessionToken(user) {
  const payloadObj = {
    uid: user.id,
    exp: Date.now() + SESSION_MAX_AGE_SEC * 1000
  };
  const payload = Buffer.from(JSON.stringify(payloadObj)).toString('base64url');
  const sig = crypto.createHmac('sha256', getAuthSecret()).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifySessionToken(token) {
  if (!token || !token.includes('.')) return null;
  const [payload, sig] = token.split('.');
  const expected = crypto.createHmac('sha256', getAuthSecret()).update(payload).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!data || !data.uid || data.exp < Date.now()) return null;
    return data.uid;
  } catch {
    return null;
  }
}

function parseCookies(req) {
  const header = req.headers.cookie || '';
  const out = {};
  header.split(';').forEach((part) => {
    const idx = part.indexOf('=');
    if (idx === -1) return;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) out[k] = decodeURIComponent(v);
  });
  return out;
}

function sanitizeUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    favoriteGenre: user.favoriteGenre || 'All Genres',
    createdAt: user.createdAt
  };
}

function getAuthenticatedUser(req) {
  const cookies = parseCookies(req);
  const token = cookies[SESSION_COOKIE_NAME];
  const uid = verifySessionToken(token);
  if (!uid) return null;
  const users = readUsers();
  const user = users.find((u) => u.id === uid);
  return user ? sanitizeUser(user) : null;
}

function sendJsonWithCookie(res, statusCode, payload, cookieValue) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
    'Set-Cookie': cookieValue
  });
  res.end(body);
}

function parseTitleAndArtist(originalName) {
  const base = path.basename(originalName, path.extname(originalName))
    .replace(/[_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (base.includes(' - ')) {
    const [artist, ...rest] = base.split(' - ');
    return {
      artist: artist.trim() || 'Local Artist',
      title: rest.join(' - ').trim() || base || 'Untitled Track'
    };
  }
  return {
    artist: 'Local Device',
    title: base || 'Untitled Track'
  };
}

function syncLibraryWithDisk() {
  const tracks = readLibrary();
  const validTracks = tracks.filter((t) =>
    t && t.storedName && fs.existsSync(path.join(UPLOADS_DIR, path.basename(t.storedName)))
  );

  const knownFiles = new Set(validTracks.map((t) => t.storedName));
  const diskFiles = fs.readdirSync(UPLOADS_DIR);
  let changed = validTracks.length !== tracks.length;

  for (const file of diskFiles) {
    if (
      file === 'library.json' ||
      file === 'library.json.tmp' ||
      file === 'library.backup.json' ||
      file === 'playlists.json' ||
      file === 'playlists.json.tmp' ||
      file === 'playlists.backup.json' ||
      file === 'users.json' ||
      file === 'users.json.tmp' ||
      file === 'users.backup.json' ||
      file === '.auth_secret' ||
      knownFiles.has(file)
    ) {
      continue;
    }
    const ext = path.extname(file).toLowerCase();
    if (!AUDIO_MIME_TYPES[ext]) continue;

    const fullPath = path.join(UPLOADS_DIR, file);
    const stat = fs.statSync(fullPath);
    if (!stat.isFile()) continue;

    const { title, artist } = parseTitleAndArtist(file);
    validTracks.push({
      id: crypto.randomUUID(),
      originalName: file,
      storedName: file,
      title,
      artist,
      size: stat.size,
      mimeType: AUDIO_MIME_TYPES[ext],
      uploadedAt: stat.mtime.toISOString(),
      favorite: false
    });
    changed = true;
  }

  if (changed || !fs.existsSync(LIBRARY_FILE)) {
    writeLibrary(validTracks);
  }
  return validTracks;
}

function formatTrackResponse(track) {
  return {
    ...track,
    url: `/api/audio/${encodeURIComponent(track.id)}`,
    downloadUrl: `/api/download/${encodeURIComponent(track.id)}`
  };
}

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store'
  });
  res.end(body);
}

function collectRequestBuffer(req, maxBytes) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;

    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error('Upload exceeds maximum allowed size (200 MB).'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function parseMultipart(buffer, boundary) {
  const files = [];
  const boundaryBuf = Buffer.from(`--${boundary}`);
  const headerSep = Buffer.from('\r\n\r\n');

  let pos = buffer.indexOf(boundaryBuf);
  while (pos !== -1) {
    const nextPos = buffer.indexOf(boundaryBuf, pos + boundaryBuf.length);
    if (nextPos === -1) break;

    let part = buffer.subarray(pos + boundaryBuf.length, nextPos);
    if (part.subarray(0, 2).toString() === '\r\n') {
      part = part.subarray(2);
    }
    if (part.subarray(part.length - 2).toString() === '\r\n') {
      part = part.subarray(0, part.length - 2);
    }

    const sepIndex = part.indexOf(headerSep);
    if (sepIndex !== -1) {
      const headersText = part.subarray(0, sepIndex).toString('utf8');
      const content = part.subarray(sepIndex + 4);
      const filenameMatch = headersText.match(/filename="([^"]+)"/i);
      const contentTypeMatch = headersText.match(/Content-Type:\s*([^\r\n]+)/i);

      if (filenameMatch && filenameMatch[1]) {
        files.push({
          filename: filenameMatch[1],
          contentType: contentTypeMatch ? contentTypeMatch[1].trim() : 'application/octet-stream',
          data: content
        });
      }
    }

    pos = nextPos;
  }

  return files;
}

function computeBufferHashes(buffer, ext) {
  const contentHash = crypto.createHash('sha256').update(buffer).digest('hex');
  let audioHash = contentHash;

  // For MP3 files, also hash the audio frame payload excluding ID3v2 / ID3v1 tags
  if (ext === '.mp3' && buffer.length > 256) {
    let start = 0;
    let end = buffer.length;
    if (buffer.length >= 10 && buffer[0] === 0x49 && buffer[1] === 0x44 && buffer[2] === 0x33) {
      const tagSize =
        ((buffer[6] & 0x7f) << 21) |
        ((buffer[7] & 0x7f) << 14) |
        ((buffer[8] & 0x7f) << 7) |
        (buffer[9] & 0x7f);
      if (10 + tagSize < end) {
        start = 10 + tagSize;
      }
    }
    if (end - start > 128 && buffer.subarray(end - 128, end - 125).toString('latin1') === 'TAG') {
      end -= 128;
    }
    if (start > 0 || end < buffer.length) {
      audioHash = crypto.createHash('sha256').update(buffer.subarray(start, end)).digest('hex');
    }
  }

  return { contentHash, audioHash };
}

function normalizeSongKey(name) {
  return String(name || '')
    .replace(/\.[^.]+$/, '')
    .replace(/^\d{10,}-[0-9a-f]{8}-/i, '')
    .replace(/\(\s*(copy|\d+)\s*\)$/i, '')
    .replace(/[-_\s]+copy(\s*\d*)?$/i, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '');
}

async function ensureTrackHashesOnDisk() {
  const snapshot = await withLibraryLock(() => syncLibraryWithDisk());
  const missing = snapshot.filter((t) => !t.contentHash || !t.audioHash);
  if (!missing.length) return snapshot;

  const computed = new Map();
  for (const track of missing) {
    const filePath = path.join(UPLOADS_DIR, path.basename(track.storedName));
    if (!fs.existsSync(filePath)) continue;
    try {
      const buf = await fs.promises.readFile(filePath);
      const ext = path.extname(track.storedName || track.originalName || '').toLowerCase();
      computed.set(track.id, computeBufferHashes(buf, ext));
    } catch {
      // Skip unreadable file
    }
  }

  if (!computed.size) return snapshot;

  return withLibraryLock(() => {
    const tracks = syncLibraryWithDisk();
    let changed = false;
    for (const track of tracks) {
      const hashes = computed.get(track.id);
      if (hashes && (!track.contentHash || !track.audioHash)) {
        track.contentHash = hashes.contentHash;
        track.audioHash = hashes.audioHash;
        changed = true;
      }
    }
    if (changed) {
      writeLibrary(tracks);
    }
    return tracks;
  });
}

function findDuplicateGroups(tracks, playlists) {
  const playlistedIds = new Set();
  for (const pl of playlists) {
    for (const tid of pl.trackIds || []) {
      playlistedIds.add(tid);
    }
  }

  function pickKeeper(group) {
    return [...group].sort((a, b) => {
      const favDiff = Number(Boolean(b.favorite)) - Number(Boolean(a.favorite));
      if (favDiff !== 0) return favDiff;
      const plDiff = Number(playlistedIds.has(b.id)) - Number(playlistedIds.has(a.id));
      if (plDiff !== 0) return plDiff;
      return new Date(a.uploadedAt || 0) - new Date(b.uploadedAt || 0);
    })[0];
  }

  // Union-find across contentHash and audioHash so identical audio is grouped together
  const parent = new Map(tracks.map((t) => [t.id, t.id]));
  const find = (x) => {
    while (parent.get(x) !== x) {
      parent.set(x, parent.get(parent.get(x)));
      x = parent.get(x);
    }
    return x;
  };
  const union = (a, b) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent.set(rb, ra);
  };

  const byContentHash = new Map();
  const byAudioHash = new Map();
  for (const t of tracks) {
    if (t.contentHash) {
      if (byContentHash.has(t.contentHash)) union(byContentHash.get(t.contentHash), t.id);
      else byContentHash.set(t.contentHash, t.id);
    }
    if (t.audioHash) {
      if (byAudioHash.has(t.audioHash)) union(byAudioHash.get(t.audioHash), t.id);
      else byAudioHash.set(t.audioHash, t.id);
    }
  }

  const exactClusterMap = new Map();
  for (const t of tracks) {
    const root = find(t.id);
    if (!exactClusterMap.has(root)) exactClusterMap.set(root, []);
    exactClusterMap.get(root).push(t);
  }

  const exactGroups = [];
  const exactRemovedIds = new Set();
  for (const group of exactClusterMap.values()) {
    if (group.length < 2) continue;
    const keep = pickKeeper(group);
    const duplicates = group.filter((t) => t.id !== keep.id);
    duplicates.forEach((d) => exactRemovedIds.add(d.id));
    exactGroups.push({
      matchType: 'exact-audio',
      reason: 'Identical audio content (SHA-256)',
      keep: formatTrackResponse(keep),
      duplicates: duplicates.map(formatTrackResponse)
    });
  }

  // Secondary check for tracks with identical normalized song name (not already in exactGroups)
  const remaining = tracks.filter((t) => !exactRemovedIds.has(t.id));
  const byNameKey = new Map();
  for (const t of remaining) {
    const key = normalizeSongKey(t.title || t.originalName);
    if (!key || key.length < 3) continue;
    if (!byNameKey.has(key)) byNameKey.set(key, []);
    byNameKey.get(key).push(t);
  }

  const similarGroups = [];
  for (const group of byNameKey.values()) {
    if (group.length < 2) continue;
    const keep = pickKeeper(group);
    const duplicates = group.filter((t) => t.id !== keep.id);
    similarGroups.push({
      matchType: 'similar-name',
      reason: 'Same normalized song title',
      keep: formatTrackResponse(keep),
      duplicates: duplicates.map(formatTrackResponse)
    });
  }

  const exactReclaimableBytes = exactGroups.reduce(
    (sum, g) => sum + g.duplicates.reduce((s, d) => s + (Number(d.size) || 0), 0),
    0
  );
  const similarReclaimableBytes = similarGroups.reduce(
    (sum, g) => sum + g.duplicates.reduce((s, d) => s + (Number(d.size) || 0), 0),
    0
  );

  return {
    totalAnalyzed: tracks.length,
    exactGroups,
    similarGroups,
    exactDuplicateCount: exactRemovedIds.size,
    similarDuplicateCount: similarGroups.reduce((s, g) => s + g.duplicates.length, 0),
    reclaimableBytes: exactReclaimableBytes + similarReclaimableBytes,
    exactReclaimableBytes
  };
}

function removeDuplicateTracksInLock(idsToRemove, keeperMap = new Map()) {
  const removeSet = new Set(idsToRemove);
  if (!removeSet.size) {
    return { removedIds: [], reclaimedBytes: 0 };
  }

  const tracks = syncLibraryWithDisk();
  const playlists = readPlaylists();
  const trackById = new Map(tracks.map((t) => [t.id, t]));
  const removedIds = [];
  let reclaimedBytes = 0;

  for (const dupId of removeSet) {
    const dup = trackById.get(dupId);
    if (!dup) continue;

    const keeperId = keeperMap.get(dupId);
    const keeper = keeperId ? trackById.get(keeperId) : null;
    if (keeper) {
      if (dup.favorite) keeper.favorite = true;
      for (const pl of playlists) {
        if (pl.trackIds.includes(dupId) && !pl.trackIds.includes(keeper.id)) {
          pl.trackIds.push(keeper.id);
        }
      }
    }

    const filePath = path.join(UPLOADS_DIR, path.basename(dup.storedName));
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
    reclaimedBytes += Number(dup.size) || 0;
    removedIds.push(dupId);
  }

  if (removedIds.length) {
    const removedLookup = new Set(removedIds);
    const remainingTracks = tracks.filter((t) => !removedLookup.has(t.id));
    writeLibrary(remainingTracks);

    let plChanged = false;
    for (const pl of playlists) {
      const nextIds = pl.trackIds.filter((tid) => !removedLookup.has(tid));
      if (nextIds.length !== pl.trackIds.length) {
        pl.trackIds = nextIds;
        pl.updatedAt = new Date().toISOString();
        plChanged = true;
      }
    }
    if (plChanged || keeperMap.size > 0) {
      writePlaylists(playlists);
    }
  }

  return { removedIds, reclaimedBytes };
}

function saveUploadedFile({ filename, contentType, data, meta = {}, hashes = null }) {
  const cleanOriginal = path.basename(filename).replace(/[<>:"/\\|?*\x00-\x1F]/g, '_');
  const ext = path.extname(cleanOriginal).toLowerCase();
  const mime = AUDIO_MIME_TYPES[ext] || (contentType && contentType.startsWith('audio/') ? contentType : null);

  if (!mime) {
    throw new Error(`Unsupported audio file format: ${cleanOriginal}`);
  }

  const computedHashes = hashes || computeBufferHashes(data, ext);
  const id = meta.id && UUID_RE.test(meta.id) ? meta.id : crypto.randomUUID();
  const safeBase = path.basename(cleanOriginal, ext).replace(/[^a-zA-Z0-9._-]+/g, '_').slice(0, 60) || 'track';
  const storedName = `${Date.now()}-${id.slice(0, 8)}-${safeBase}${ext || '.mp3'}`;
  const destPath = path.join(UPLOADS_DIR, storedName);

  fs.writeFileSync(destPath, data);

  const parsed = parseTitleAndArtist(cleanOriginal);
  return {
    id,
    originalName: cleanOriginal,
    storedName,
    title: meta.title ? meta.title.slice(0, 120) : parsed.title,
    artist: meta.artist ? meta.artist.slice(0, 120) : parsed.artist,
    size: data.length,
    mimeType: mime,
    contentHash: computedHashes.contentHash,
    audioHash: computedHashes.audioHash,
    uploadedAt: meta.uploadedAt && !Number.isNaN(Date.parse(meta.uploadedAt))
      ? meta.uploadedAt
      : new Date().toISOString(),
    favorite: Boolean(meta.favorite)
  };
}

function pipeStreamSafely(filePath, res, options = {}) {
  const stream = fs.createReadStream(filePath, options);
  res.on('close', () => {
    if (!stream.destroyed) stream.destroy();
  });
  stream.on('error', () => {
    if (!res.headersSent) {
      sendJson(res, 500, { error: 'Failed to read audio stream.' });
    } else if (!res.destroyed) {
      res.destroy();
    }
  });
  stream.pipe(res);
}

function serveAudioStream(req, res, track) {
  const filePath = path.join(UPLOADS_DIR, path.basename(track.storedName));
  if (!fs.existsSync(filePath)) {
    sendJson(res, 404, { error: 'Audio file not found on disk.' });
    return;
  }

  const stat = fs.statSync(filePath);
  const fileSize = stat.size;
  const range = req.headers.range;
  const contentType = track.mimeType || 'audio/mpeg';

  if (range) {
    const parts = range.replace(/bytes=/, '').split('-');
    const start = parseInt(parts[0], 10);
    const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;

    if (Number.isNaN(start) || start >= fileSize || end >= fileSize || start > end) {
      res.writeHead(416, { 'Content-Range': `bytes */${fileSize}` });
      res.end();
      return;
    }

    const chunkSize = end - start + 1;
    res.writeHead(206, {
      'Content-Range': `bytes ${start}-${end}/${fileSize}`,
      'Accept-Ranges': 'bytes',
      'Content-Length': chunkSize,
      'Content-Type': contentType,
      'Cache-Control': 'public, max-age=31536000, immutable'
    });
    pipeStreamSafely(filePath, res, { start, end });
    return;
  }

  res.writeHead(200, {
    'Content-Length': fileSize,
    'Content-Type': contentType,
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'public, max-age=31536000, immutable'
  });
  pipeStreamSafely(filePath, res);
}

function serveDownloadFile(res, track) {
  const filePath = path.join(UPLOADS_DIR, path.basename(track.storedName));
  if (!fs.existsSync(filePath)) {
    sendJson(res, 404, { error: 'Audio file not found on disk.' });
    return;
  }

  const stat = fs.statSync(filePath);
  const rawName = path.basename(track.originalName || track.storedName || 'track.mp3');
  const asciiFallback = rawName.replace(/[^\x20-\x7E]+/g, '_').replace(/["\\]/g, '_');
  const encodedName = encodeURIComponent(rawName);

  res.writeHead(200, {
    'Content-Length': stat.size,
    'Content-Type': track.mimeType || 'application/octet-stream',
    'Content-Disposition': `attachment; filename="${asciiFallback}"; filename*=UTF-8''${encodedName}`,
    'Cache-Control': 'no-store'
  });
  pipeStreamSafely(filePath, res);
}

function serveApkDownload(req, res, filePath = APK_FILE, downloadName = APK_DOWNLOAD_NAME) {
  if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
    sendJson(res, 404, { error: 'Android APK package is not available yet.' });
    return;
  }

  const stat = fs.statSync(filePath);
  const encodedName = encodeURIComponent(downloadName);
  res.writeHead(200, {
    'Content-Length': stat.size,
    'Content-Type': APK_MIME_TYPE,
    'Content-Disposition': `attachment; filename="${downloadName}"; filename*=UTF-8''${encodedName}`,
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'no-store'
  });

  if (req.method === 'HEAD') {
    res.end();
    return;
  }
  pipeStreamSafely(filePath, res);
}

function serveStaticFile(req, res, urlPath) {
  const safePath = urlPath === '/' ? '/index.html' : decodeURIComponent(urlPath);
  const resolved = path.normalize(path.join(PUBLIC_DIR, safePath));

  if (!resolved.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  if (!fs.existsSync(resolved) || fs.statSync(resolved).isDirectory()) {
    res.writeHead(404);
    res.end('Not found');
    return;
  }

  const ext = path.extname(resolved).toLowerCase();
  if (ext === '.apk') {
    serveApkDownload(req, res, resolved, APK_DOWNLOAD_NAME);
    return;
  }
  const mime = STATIC_MIME_TYPES[ext] || 'application/octet-stream';
  res.writeHead(200, { 'Content-Type': mime });
  pipeStreamSafely(resolved, res);
}

function decodeHeaderText(value) {
  if (!value) return '';
  try {
    return decodeURIComponent(String(value)).trim();
  } catch {
    return String(value).trim();
  }
}

const server = http.createServer(async (req, res) => {
  try {
    const reqUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    const pathname = reqUrl.pathname;

    if (pathname === '/api/auth/me' && req.method === 'GET') {
      const user = await withLibraryLock(() => getAuthenticatedUser(req));
      sendJson(res, 200, { user });
      return;
    }

    if (pathname === '/api/auth/signup' && req.method === 'POST') {
      const body = await collectRequestBuffer(req, 1024 * 32);
      const payload = JSON.parse(body.toString('utf8') || '{}');
      const name = typeof payload.name === 'string' ? payload.name.trim().slice(0, 80) : '';
      const email = typeof payload.email === 'string' ? payload.email.trim().toLowerCase().slice(0, 120) : '';
      const password = typeof payload.password === 'string' ? payload.password : '';
      const favoriteGenre = typeof payload.favoriteGenre === 'string'
        ? payload.favoriteGenre.trim().slice(0, 50)
        : 'All Genres';

      if (!name || name.length < 2) {
        sendJson(res, 400, { error: 'Please enter your name (at least 2 characters).' });
        return;
      }
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        sendJson(res, 400, { error: 'Please enter a valid email address.' });
        return;
      }
      if (password.length < 6) {
        sendJson(res, 400, { error: 'Password must be at least 6 characters.' });
        return;
      }

      const createdUser = await withLibraryLock(() => {
        const users = readUsers();
        if (users.some((u) => u.email === email)) {
          const err = new Error('An account with this email already exists. Please log in.');
          err.statusCode = 409;
          throw err;
        }
        const user = {
          id: crypto.randomUUID(),
          name,
          email,
          favoriteGenre: favoriteGenre || 'All Genres',
          passwordHash: hashPassword(password),
          createdAt: new Date().toISOString()
        };
        users.push(user);
        writeUsers(users);
        return user;
      });

      const token = createSessionToken(createdUser);
      const cookie = `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${SESSION_MAX_AGE_SEC}`;
      sendJsonWithCookie(res, 201, { user: sanitizeUser(createdUser) }, cookie);
      return;
    }

    if (pathname === '/api/auth/login' && req.method === 'POST') {
      const body = await collectRequestBuffer(req, 1024 * 32);
      const payload = JSON.parse(body.toString('utf8') || '{}');
      const email = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '';
      const password = typeof payload.password === 'string' ? payload.password : '';

      if (!email || !password) {
        sendJson(res, 400, { error: 'Email and password are required.' });
        return;
      }

      const matchedUser = await withLibraryLock(() => {
        const users = readUsers();
        const found = users.find((u) => u.email === email);
        if (!found || !verifyPassword(password, found.passwordHash)) {
          return null;
        }
        return found;
      });

      if (!matchedUser) {
        sendJson(res, 401, { error: 'Invalid email or password.' });
        return;
      }

      const token = createSessionToken(matchedUser);
      const cookie = `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${SESSION_MAX_AGE_SEC}`;
      sendJsonWithCookie(res, 200, { user: sanitizeUser(matchedUser) }, cookie);
      return;
    }

    if (pathname === '/api/auth/logout' && req.method === 'POST') {
      const cookie = `${SESSION_COOKIE_NAME}=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0`;
      sendJsonWithCookie(res, 200, { ok: true }, cookie);
      return;
    }

    if (pathname === '/api/health' && req.method === 'GET') {
      const tracks = await withLibraryLock(() => syncLibraryWithDisk());
      sendJson(res, 200, {
        status: 'ok',
        uptimeSeconds: Math.round(process.uptime()),
        trackCount: tracks.length
      });
      return;
    }

    if (pathname === '/api/app/info' && req.method === 'GET') {
      const available = fs.existsSync(APK_FILE) && fs.statSync(APK_FILE).isFile();
      const size = available ? fs.statSync(APK_FILE).size : 0;
      sendJson(res, 200, {
        available,
        fileName: APK_DOWNLOAD_NAME,
        version: '1.0.0',
        size,
        downloadUrl: '/api/app/download'
      });
      return;
    }

    if (pathname === '/api/app/download' && (req.method === 'GET' || req.method === 'HEAD')) {
      serveApkDownload(req, res);
      return;
    }

    if (pathname === '/api/storage-info' && req.method === 'GET') {
      const tracks = await withLibraryLock(() => syncLibraryWithDisk());
      const totalBytes = tracks.reduce((sum, t) => sum + (Number(t.size) || 0), 0);
      sendJson(res, 200, {
        storageMode: CUSTOM_DATA_DIR ? 'persistent-volume' : 'local-disk',
        dataDirConfigured: Boolean(CUSTOM_DATA_DIR),
        trackCount: tracks.length,
        totalBytes
      });
      return;
    }

    if (pathname === '/api/tracks' && req.method === 'GET') {
      const tracks = await withLibraryLock(() => syncLibraryWithDisk());
      sendJson(res, 200, {
        tracks: tracks.map(formatTrackResponse)
      });
      return;
    }

    if (pathname === '/api/upload' && req.method === 'POST') {
      const contentType = req.headers['content-type'] || '';
      const body = await collectRequestBuffer(req, MAX_UPLOAD_BYTES);
      await ensureTrackHashesOnDisk();

      const result = await withLibraryLock(() => {
        const existing = syncLibraryWithDisk();
        const uploadedTracks = [];
        const skippedDuplicates = [];
        const matchedExistingTracks = [];

        const findExactMatch = (hashes, filename, size) => {
          const nameKey = normalizeSongKey(filename);
          const allCandidates = [...uploadedTracks, ...existing];
          return allCandidates.find((t) => {
            if (t.contentHash && t.contentHash === hashes.contentHash) return true;
            if (t.audioHash && hashes.audioHash && t.audioHash === hashes.audioHash) return true;
            if (nameKey && t.size === size && normalizeSongKey(t.originalName) === nameKey) return true;
            return false;
          });
        };

        const processPart = ({ filename, contentType: partMime, data, meta = {} }) => {
          const cleanName = path.basename(filename).replace(/[<>:"/\\|?*\x00-\x1F]/g, '_');
          const ext = path.extname(cleanName).toLowerCase();
          const mime = AUDIO_MIME_TYPES[ext] || (partMime && partMime.startsWith('audio/') ? partMime : null);
          if (!mime) {
            const err = new Error(`Unsupported audio file format: ${cleanName}`);
            err.statusCode = 400;
            throw err;
          }

          if (meta.id && UUID_RE.test(meta.id)) {
            const byId = existing.find((t) => t.id === meta.id);
            if (byId) {
              matchedExistingTracks.push(byId);
              return;
            }
          }

          const hashes = computeBufferHashes(data, ext);
          const dup = findExactMatch(hashes, cleanName, data.length);
          if (dup) {
            skippedDuplicates.push({
              filename: cleanName,
              matchedTrackId: dup.id,
              matchedTitle: dup.title,
              reason: 'Identical song already in library'
            });
            return;
          }

          uploadedTracks.push(saveUploadedFile({ filename, contentType: partMime, data, meta, hashes }));
        };

        if (contentType.includes('multipart/form-data')) {
          const boundaryMatch = contentType.match(/boundary=(?:"([^"]+)"|([^;]+))/i);
          if (!boundaryMatch) {
            const err = new Error('Invalid multipart upload boundary.');
            err.statusCode = 400;
            throw err;
          }
          const boundary = boundaryMatch[1] || boundaryMatch[2];
          const parts = parseMultipart(body, boundary);
          if (!parts.length) {
            const err = new Error('No audio files found in upload.');
            err.statusCode = 400;
            throw err;
          }
          for (const part of parts) {
            processPart(part);
          }
        } else {
          const rawName = req.headers['x-file-name'];
          if (!rawName) {
            const err = new Error('Missing X-File-Name header.');
            err.statusCode = 400;
            throw err;
          }
          const filename = decodeHeaderText(rawName);
          const requestedId = decodeHeaderText(req.headers['x-track-id']);
          const meta = {
            id: requestedId,
            title: decodeHeaderText(req.headers['x-track-title']),
            artist: decodeHeaderText(req.headers['x-track-artist']),
            favorite: req.headers['x-track-favorite'] === 'true',
            uploadedAt: decodeHeaderText(req.headers['x-track-uploaded-at'])
          };
          processPart({ filename, contentType, data: body, meta });
        }

        let cleanedDuplicates = { removedIds: [], reclaimedBytes: 0 };
        if (req.headers['x-auto-clean'] === 'true') {
          const playlists = readPlaylists();
          const analysis = findDuplicateGroups([...uploadedTracks, ...existing], playlists);
          if (analysis.exactGroups.length > 0) {
            const keeperMap = new Map();
            const toRemove = [];
            for (const grp of analysis.exactGroups) {
              for (const d of grp.duplicates) {
                toRemove.push(d.id);
                keeperMap.set(d.id, grp.keep.id);
              }
            }
            if (uploadedTracks.length) {
              writeLibrary([...uploadedTracks, ...existing]);
            }
            cleanedDuplicates = removeDuplicateTracksInLock(toRemove, keeperMap);
          } else if (uploadedTracks.length) {
            writeLibrary([...uploadedTracks, ...existing]);
          }
        } else if (uploadedTracks.length) {
          writeLibrary([...uploadedTracks, ...existing]);
        }

        const removedSet = new Set(cleanedDuplicates.removedIds);
        return {
          tracks: uploadedTracks.filter((t) => !removedSet.has(t.id)),
          matchedExistingTracks,
          skippedDuplicates,
          cleanedDuplicates
        };
      });

      const status = result.tracks.length > 0 ? 201 : 200;
      sendJson(res, status, {
        tracks: [...result.tracks, ...result.matchedExistingTracks].map(formatTrackResponse),
        skippedDuplicates: result.skippedDuplicates,
        cleanedDuplicateIds: result.cleanedDuplicates.removedIds,
        reclaimedBytes: result.cleanedDuplicates.reclaimedBytes
      });
      return;
    }

    if (pathname === '/api/duplicates/analyze' && req.method === 'POST') {
      const tracks = await ensureTrackHashesOnDisk();
      const playlists = await withLibraryLock(() => readPlaylists());
      const analysis = findDuplicateGroups(tracks, playlists);
      sendJson(res, 200, analysis);
      return;
    }

    if (pathname === '/api/duplicates/remove' && req.method === 'POST') {
      const body = await collectRequestBuffer(req, 1024 * 256);
      const payload = JSON.parse(body.toString('utf8') || '{}');
      const tracks = await ensureTrackHashesOnDisk();

      const outcome = await withLibraryLock(() => {
        const playlists = readPlaylists();
        const analysis = findDuplicateGroups(tracks, playlists);
        const keeperMap = new Map();
        const idsToRemove = [];

        if (Array.isArray(payload.ids) && payload.ids.length) {
          const allGroups = [...analysis.exactGroups, ...analysis.similarGroups];
          const requestedSet = new Set(payload.ids.map(String));
          for (const grp of allGroups) {
            for (const dup of grp.duplicates) {
              if (requestedSet.has(dup.id)) {
                idsToRemove.push(dup.id);
                keeperMap.set(dup.id, grp.keep.id);
              }
            }
          }
          for (const id of requestedSet) {
            if (!keeperMap.has(id)) idsToRemove.push(id);
          }
        } else {
          const includeSimilar = payload.mode === 'all';
          const groups = includeSimilar
            ? [...analysis.exactGroups, ...analysis.similarGroups]
            : analysis.exactGroups;
          for (const grp of groups) {
            for (const dup of grp.duplicates) {
              idsToRemove.push(dup.id);
              keeperMap.set(dup.id, grp.keep.id);
            }
          }
        }

        const resRemove = removeDuplicateTracksInLock(idsToRemove, keeperMap);
        const remainingTracks = syncLibraryWithDisk();
        const updatedPlaylists = readPlaylists();
        return {
          ...resRemove,
          tracks: remainingTracks.map(formatTrackResponse),
          playlists: updatedPlaylists
        };
      });

      sendJson(res, 200, {
        removedIds: outcome.removedIds,
        removedCount: outcome.removedIds.length,
        reclaimedBytes: outcome.reclaimedBytes,
        tracks: outcome.tracks,
        playlists: outcome.playlists
      });
      return;
    }

    if (pathname.startsWith('/api/audio/') && req.method === 'GET') {
      const id = decodeURIComponent(pathname.slice('/api/audio/'.length));
      const tracks = await withLibraryLock(() => syncLibraryWithDisk());
      const track = tracks.find((t) => t.id === id);
      if (!track) {
        sendJson(res, 404, { error: 'Track not found.' });
        return;
      }
      serveAudioStream(req, res, track);
      return;
    }

    if (pathname.startsWith('/api/download/') && req.method === 'GET') {
      const id = decodeURIComponent(pathname.slice('/api/download/'.length));
      const tracks = await withLibraryLock(() => syncLibraryWithDisk());
      const track = tracks.find((t) => t.id === id);
      if (!track) {
        sendJson(res, 404, { error: 'Track not found.' });
        return;
      }
      serveDownloadFile(res, track);
      return;
    }

    if (pathname === '/api/playlists' && req.method === 'GET') {
      const playlists = await withLibraryLock(() => readPlaylists());
      sendJson(res, 200, { playlists });
      return;
    }

    if (pathname === '/api/playlists' && req.method === 'POST') {
      const body = await collectRequestBuffer(req, 1024 * 64);
      const payload = JSON.parse(body.toString('utf8') || '{}');
      const name = typeof payload.name === 'string' ? payload.name.trim().slice(0, 80) : '';
      if (!name) {
        sendJson(res, 400, { error: 'Playlist name is required.' });
        return;
      }

      const playlist = await withLibraryLock(() => {
        const playlists = readPlaylists();
        const requestedId = typeof payload.id === 'string' && UUID_RE.test(payload.id) ? payload.id : null;
        if (requestedId) {
          const existing = playlists.find((p) => p.id === requestedId);
          if (existing) return existing;
        }
        const now = new Date().toISOString();
        const created = {
          id: requestedId || crypto.randomUUID(),
          name,
          description: typeof payload.description === 'string' ? payload.description.trim().slice(0, 200) : '',
          trackIds: Array.isArray(payload.trackIds) ? Array.from(new Set(payload.trackIds.map(String))) : [],
          createdAt: now,
          updatedAt: now
        };
        playlists.unshift(created);
        writePlaylists(playlists);
        return created;
      });

      sendJson(res, 201, { playlist });
      return;
    }

    if (pathname.startsWith('/api/playlists/') && req.method === 'PATCH') {
      const id = decodeURIComponent(pathname.slice('/api/playlists/'.length));
      const body = await collectRequestBuffer(req, 1024 * 128);
      const updates = JSON.parse(body.toString('utf8') || '{}');

      const updated = await withLibraryLock(() => {
        const playlists = readPlaylists();
        const index = playlists.findIndex((p) => p.id === id);
        if (index === -1) return null;

        const pl = playlists[index];
        if (typeof updates.name === 'string' && updates.name.trim()) {
          pl.name = updates.name.trim().slice(0, 80);
        }
        if (typeof updates.description === 'string') {
          pl.description = updates.description.trim().slice(0, 200);
        }
        if (Array.isArray(updates.trackIds)) {
          pl.trackIds = Array.from(new Set(updates.trackIds.map(String)));
        }
        if (typeof updates.addTrackId === 'string' && updates.addTrackId) {
          if (!pl.trackIds.includes(updates.addTrackId)) {
            pl.trackIds.push(updates.addTrackId);
          }
        }
        if (typeof updates.removeTrackId === 'string' && updates.removeTrackId) {
          pl.trackIds = pl.trackIds.filter((tid) => tid !== updates.removeTrackId);
        }
        pl.updatedAt = new Date().toISOString();
        writePlaylists(playlists);
        return pl;
      });

      if (!updated) {
        sendJson(res, 404, { error: 'Playlist not found.' });
        return;
      }
      sendJson(res, 200, { playlist: updated });
      return;
    }

    if (pathname.startsWith('/api/playlists/') && req.method === 'DELETE') {
      const id = decodeURIComponent(pathname.slice('/api/playlists/'.length));
      const deleted = await withLibraryLock(() => {
        const playlists = readPlaylists();
        const index = playlists.findIndex((p) => p.id === id);
        if (index === -1) return false;
        playlists.splice(index, 1);
        writePlaylists(playlists);
        return true;
      });

      if (!deleted) {
        sendJson(res, 404, { error: 'Playlist not found.' });
        return;
      }
      sendJson(res, 200, { deleted: id });
      return;
    }

    if (pathname.startsWith('/api/tracks/') && req.method === 'PATCH') {
      const id = decodeURIComponent(pathname.slice('/api/tracks/'.length));
      const body = await collectRequestBuffer(req, 1024 * 64);
      const updates = JSON.parse(body.toString('utf8') || '{}');

      const updatedTrack = await withLibraryLock(() => {
        const tracks = syncLibraryWithDisk();
        const index = tracks.findIndex((t) => t.id === id);
        if (index === -1) return null;

        if (typeof updates.favorite === 'boolean') {
          tracks[index].favorite = updates.favorite;
        }
        if (typeof updates.title === 'string' && updates.title.trim()) {
          tracks[index].title = updates.title.trim().slice(0, 120);
        }
        if (typeof updates.artist === 'string' && updates.artist.trim()) {
          tracks[index].artist = updates.artist.trim().slice(0, 120);
        }

        writeLibrary(tracks);
        return tracks[index];
      });

      if (!updatedTrack) {
        sendJson(res, 404, { error: 'Track not found.' });
        return;
      }

      sendJson(res, 200, { track: formatTrackResponse(updatedTrack) });
      return;
    }

    if (pathname.startsWith('/api/tracks/') && req.method === 'DELETE') {
      const id = decodeURIComponent(pathname.slice('/api/tracks/'.length));
      const deleted = await withLibraryLock(() => {
        const tracks = syncLibraryWithDisk();
        const index = tracks.findIndex((t) => t.id === id);
        if (index === -1) return false;

        const [removed] = tracks.splice(index, 1);
        const filePath = path.join(UPLOADS_DIR, path.basename(removed.storedName));
        if (fs.existsSync(filePath)) {
          fs.unlinkSync(filePath);
        }
        writeLibrary(tracks);

        // Clean deleted track out of custom playlists
        const playlists = readPlaylists();
        let plChanged = false;
        for (const pl of playlists) {
          const nextIds = pl.trackIds.filter((tid) => tid !== id);
          if (nextIds.length !== pl.trackIds.length) {
            pl.trackIds = nextIds;
            pl.updatedAt = new Date().toISOString();
            plChanged = true;
          }
        }
        if (plChanged) {
          writePlaylists(playlists);
        }
        return true;
      });

      if (!deleted) {
        sendJson(res, 404, { error: 'Track not found.' });
        return;
      }

      sendJson(res, 200, { deleted: id });
      return;
    }

    serveStaticFile(req, res, pathname);
  } catch (err) {
    sendJson(res, err.statusCode || 500, { error: err.message || 'Internal server error.' });
  }
});

server.keepAliveTimeout = 65000;
server.headersTimeout = 66000;

// Ensure initial library index exists at boot, then warm SHA-256 hashes in background
withLibraryLock(() => syncLibraryWithDisk());
setTimeout(() => {
  ensureTrackHashesOnDisk().catch(() => {});
}, 1000);

server.listen(PORT, () => {
  console.log(`Sonic Beat music app running at http://localhost:${PORT} (storage: ${UPLOADS_DIR})`);
});
