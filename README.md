# 🎵 MusicAPP — Discord Müzik Botu

YouTube'dan yüksek kaliteli ses akışı sağlayan, Discord.js v14 tabanlı bir müzik botu. Components V2 arayüzü, playlist/favori yönetimi ve kuyruk sistemi içerir.

---

## ✨ Özellikler

- YouTube arama ve direkt URL desteği
- İnteraktif arama sonuçları (5 seçenek, 30 sn timeout)
- Gerçek zamanlı ilerleme çubuğu ile Now Playing kartı
- Kuyruk sistemi (sıralı çalma)
- Döngü modu (loop)
- Ses seviyesi kontrolü (0–200%)
- Favori şarkı yönetimi (kullanıcı bazlı)
- Özel playlist oluşturma ve yönetme
- Discord Components V2 modern arayüz
- FFmpeg ile Opus stream (düşük gecikme)

---

## 📋 Gereksinimler

| Gereksinim | Versiyon |
|---|---|
| [Node.js](https://nodejs.org) | v18 veya üzeri |
| [FFmpeg](https://ffmpeg.org) | Herhangi (ffmpeg-static ile otomatik) |
| [yt-dlp](https://github.com/yt-dlp/yt-dlp) | Son sürüm |
| Discord Bot Token | — |

> **Not:** `yt-dlp` sisteminizde PATH'te erişilebilir olmalıdır. `youtube-dl-exec` paketi arka planda yt-dlp'yi çağırır.

---

## 🚀 Kurulum

### 1. Repoyu Klonla

```bash
git clone https://github.com/anythingedition/discord-music-bot.git
cd MusicAPP
```

### 2. Bağımlılıkları Yükle

```bash
npm install
```

### 3. yt-dlp Kur

**Windows:**
```bash
winget install yt-dlp
# veya
pip install yt-dlp
```

**Linux/macOS:**
```bash
sudo curl -L https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp -o /usr/local/bin/yt-dlp
sudo chmod a+rx /usr/local/bin/yt-dlp
```

### 4. Bot Yapılandırması

`config.json` dosyasını düzenle:

```json
{
  "token": "DISCORD_BOT_TOKEN_BURAYA",
  "clientId": "BOT_CLIENT_ID_BURAYA"
}
```

> ⚠️ `config.json` dosyasını asla herkese açık bir yere yükleme. Token'ını güvende tut.

### 5. Slash Komutlarını Kaydet

Komutları Discord'a kaydetmek için ayrı bir deploy scripti çalıştırman gerekir. Örnek:

```bash
node deploy-commands.js
```

> Eğer deploy scriptin yoksa, `handlers/commandHandler.js` dosyasına bakarak komutların nasıl kaydedildiğini inceleyebilirsin.

### 6. Botu Başlat

```bash
node index.js
```

---

## ⚙️ Discord Bot Ayarları

[Discord Developer Portal](https://discord.com/developers/applications) üzerinden botuna şu izinleri ver:

**Bot Permissions:**
- `Send Messages`
- `Connect`
- `Speak`
- `Use Slash Commands`
- `Read Message History`

**Privileged Gateway Intents (gerekli değil ama önerilir):**
- `Server Members Intent` — isteğe bağlı
- `Message Content Intent` — isteğe bağlı

**OAuth2 Scopes:**
- `bot`
- `applications.commands`

---

## 📁 Proje Yapısı

```
MusicAPP/
├── commands/
│   └── music/
│       ├── play.js          # Şarkı çalma & arama
│       ├── queue.js         # Kuyruğu görüntüleme
│       ├── skip.js          # Şarkı geçme
│       ├── stop.js          # Müziği durdurma & kanaldan ayrılma
│       ├── pause.js         # Duraklatma / devam ettirme
│       ├── nowplaying.js    # Şu an çalanı gösterme
│       ├── loop.js          # Döngü modu
│       ├── volume.js        # Ses seviyesi
│       ├── favorites.js     # Favori yönetimi
│       └── playlist.js      # Playlist yönetimi
├── events/
│   ├── client/
│   │   └── ready.js         # Bot hazır olayı
│   └── interaction/
│       └── interactionCreate.js  # Komut yönlendirici
├── handlers/
│   ├── commandHandler.js    # Komutları yükler
│   └── eventHandler.js      # Olayları yükler
├── utils/
│   ├── playerManager.js     # Ses oynatıcı (GuildQueue sınıfı)
│   └── dataManager.js       # Kullanıcı verisi (favori & playlist)
├── data/
│   ├── userdata.json        # Kullanıcı favori & playlist verileri
│   └── 247playlist.json     # 7/24 mod verisi
├── config.json              # Bot token & client ID
├── emojis.json              # Özelleştirilebilir emoji seti
├── index.js                 # Giriş noktası
└── package.json
```

---

## 🎮 Komutlar

### Oynatma

| Komut | Açıklama |
|---|---|
| `/play <şarkı>` | Şarkı adı veya YouTube URL ile çalar. Ad girilirse 5 sonuç listeler. |
| `/skip` | Mevcut şarkıyı geçer. |
| `/stop` | Müziği durdurur ve ses kanalından ayrılır. |
| `/pause` | Şarkıyı duraklatır veya devam ettirir. |
| `/nowplaying` | Şu an çalan şarkıyı ilerleme çubuğuyla gösterir. |
| `/queue` | Mevcut kuyruğu listeler (ilk 10 şarkı). |
| `/loop` | Döngü modunu açar/kapatır. |
| `/volume [seviye]` | Ses seviyesini görüntüler veya ayarlar (0–200). |

### Favoriler

| Komut | Açıklama |
|---|---|
| `/favorites add` | Şu an çalan şarkıyı favorilere ekler. |
| `/favorites list` | Favori şarkılarını listeler. |
| `/favorites play` | Tüm favorileri kuyruğa ekler. |
| `/favorites remove <url>` | Belirtilen şarkıyı favorilerden kaldırır. |
| `/favorites clear` | Tüm favorileri temizler. |

### Playlist

| Komut | Açıklama |
|---|---|
| `/playlist create <ad>` | Yeni playlist oluşturur. |
| `/playlist add <liste> <şarkı>` | Playlist'e şarkı ekler. |
| `/playlist remove <liste> <url>` | Playlist'ten şarkı kaldırır. |
| `/playlist list` | Tüm playlistleri listeler. |
| `/playlist view <liste>` | Playlist içeriğini görüntüler. |
| `/playlist play <liste>` | Playlist'i kuyruğa ekler. |
| `/playlist delete <liste>` | Playlist'i siler. |

---

## 🎨 Emoji Özelleştirme

`emojis.json` dosyasını düzenleyerek tüm arayüz ikonlarını kendi sunucunun özel emojileriyle değiştirebilirsin:

```json
{
  "player": {
    "skip": "⏭️",
    "pause": "⏸️",
    "stop": "⏹️",
    "loop": "🔁"
  },
  "status": {
    "playing": "▶️",
    "paused": "⏸️",
    "loading": "⏳"
  }
}
```

Özel sunucu emojisi kullanmak için format: `<:emoji_adi:emoji_id>`

---

## 🍪 YouTube Kısıtlaması (İsteğe Bağlı)

Age-restricted veya bölge kısıtlı videolar için `cookies.txt` dosyasını proje kök dizinine ekle:

```
# YouTube çerezlerini Netscape formatında dışa aktar
# Tarayıcı eklentisi: "Get cookies.txt LOCALLY"
```

Dosya varsa `playerManager.js` otomatik olarak algılar ve kullanır.

---

## 🛠️ Sorun Giderme

**Bot sese bağlanmıyor:**
- Botun `Connect` ve `Speak` izinleri var mı kontrol et.
- `GuildVoiceStates` intent'inin açık olduğundan emin ol.

**`yt-dlp` bulunamıyor hatası:**
- `yt-dlp` PATH'te erişilebilir mi: `yt-dlp --version`
- `npm install` sonrası `youtube-dl-exec` paketinin doğru kurulduğunu doğrula.

**Komutlar görünmüyor:**
- Slash komutlarını Discord API'ye kaydettiğinden emin ol (`deploy-commands.js`).
- Global komutların yayılması 1 saate kadar sürebilir; guild bazlı kayıt anlıktır.

**Ses kesiliyor / çalınmıyor:**
- `ffmpeg-static` paketi kurulu mu kontrol et.
- `node index.js` çıktısında `[Stream Hatası]` varsa video kısıtlı olabilir — cookies.txt dene.

---

## 📦 Kullanılan Paketler

| Paket | Amaç |
|---|---|
| `discord.js` | Discord API istemcisi |
| `@discordjs/voice` | Ses bağlantısı ve stream |
| `youtube-dl-exec` | yt-dlp wrapper (meta & URL çekimi) |
| `ffmpeg-static` | Ses dönüştürme (FFmpeg binary) |
| `@discordjs/opus` | Opus ses codec |
| `sodium-native` | Şifreli ses iletimi |
| `prism-media` | Medya stream desteği |

---

## 📄 Lisans

ISC
