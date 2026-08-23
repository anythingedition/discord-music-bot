/**
 * dataManager.js — Kullanıcı favori & playlist verilerini yönetir.
 * Tüm veriler data/userdata.json'da saklanır.
 */

const fs   = require('fs');
const path = require('path');

const DATA_PATH = path.join(__dirname, '..', 'data', 'userdata.json');

// ── Yardımcılar ────────────────────────────────────────────────────

function load() {
  try {
    const raw = fs.readFileSync(DATA_PATH, 'utf8');
    return JSON.parse(raw);
  } catch {
    return { favorites: {}, playlists: {} };
  }
}

function save(data) {
  fs.writeFileSync(DATA_PATH, JSON.stringify(data, null, 2), 'utf8');
}

// ── FAVORİLER ──────────────────────────────────────────────────────

/**
 * Kullanıcının favorilerini döndürür.
 * @returns {Array<{title,url,duration,thumbnail,addedAt}>}
 */
function getFavorites(userId) {
  const data = load();
  return data.favorites[userId] || [];
}

/**
 * Şarkıyı favorilere ekler. Zaten varsa false döner.
 */
function addFavorite(userId, track) {
  const data = load();
  if (!data.favorites[userId]) data.favorites[userId] = [];

  const exists = data.favorites[userId].some(t => t.url === track.url);
  if (exists) return false;

  data.favorites[userId].push({
    title:     track.title,
    url:       track.url,
    duration:  track.duration,
    thumbnail: track.thumbnail || '',
    addedAt:   Date.now(),
  });
  save(data);
  return true;
}

/**
 * Şarkıyı favorilerden kaldırır. Bulunamazsa false döner.
 */
function removeFavorite(userId, url) {
  const data = load();
  if (!data.favorites[userId]) return false;

  const before = data.favorites[userId].length;
  data.favorites[userId] = data.favorites[userId].filter(t => t.url !== url);
  if (data.favorites[userId].length === before) return false;

  save(data);
  return true;
}

/**
 * Favorileri temizler.
 */
function clearFavorites(userId) {
  const data = load();
  data.favorites[userId] = [];
  save(data);
}

// ── PLAYLİSTLER ────────────────────────────────────────────────────

/**
 * Kullanıcının tüm playlistlerini döndürür.
 * @returns {Object<string, {name, tracks, createdAt}>}
 */
function getPlaylists(userId) {
  const data = load();
  return data.playlists[userId] || {};
}

/**
 * Tek bir playlist döndürür.
 */
function getPlaylist(userId, name) {
  const lists = getPlaylists(userId);
  return lists[name.toLowerCase()] || null;
}

/**
 * Yeni playlist oluşturur. Zaten varsa false döner.
 */
function createPlaylist(userId, name) {
  const data = load();
  if (!data.playlists[userId]) data.playlists[userId] = {};

  const key = name.toLowerCase();
  if (data.playlists[userId][key]) return false;

  data.playlists[userId][key] = {
    name:      name,
    tracks:    [],
    createdAt: Date.now(),
  };
  save(data);
  return true;
}

/**
 * Playlist'e şarkı ekler.
 */
function addToPlaylist(userId, name, track) {
  const data = load();
  const key  = name.toLowerCase();
  if (!data.playlists[userId]?.[key]) return 'notfound';

  const exists = data.playlists[userId][key].tracks.some(t => t.url === track.url);
  if (exists) return 'exists';

  data.playlists[userId][key].tracks.push({
    title:     track.title,
    url:       track.url,
    duration:  track.duration,
    thumbnail: track.thumbnail || '',
    addedAt:   Date.now(),
  });
  save(data);
  return 'ok';
}

/**
 * Playlist'ten şarkı kaldırır.
 */
function removeFromPlaylist(userId, name, url) {
  const data = load();
  const key  = name.toLowerCase();
  if (!data.playlists[userId]?.[key]) return false;

  const before = data.playlists[userId][key].tracks.length;
  data.playlists[userId][key].tracks = data.playlists[userId][key].tracks.filter(t => t.url !== url);
  if (data.playlists[userId][key].tracks.length === before) return false;

  save(data);
  return true;
}

/**
 * Playlist'i siler.
 */
function deletePlaylist(userId, name) {
  const data = load();
  const key  = name.toLowerCase();
  if (!data.playlists[userId]?.[key]) return false;

  delete data.playlists[userId][key];
  save(data);
  return true;
}

/**
 * Tüm kullanıcı verisini döndürür (web dashboard için).
 */
function getAllData() {
  return load();
}

module.exports = {
  getFavorites,
  addFavorite,
  removeFavorite,
  clearFavorites,
  getPlaylists,
  getPlaylist,
  createPlaylist,
  addToPlaylist,
  removeFromPlaylist,
  deletePlaylist,
  getAllData,
};
