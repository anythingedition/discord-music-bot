const {
  joinVoiceChannel,
  createAudioPlayer,
  createAudioResource,
  AudioPlayerStatus,
  StreamType,
} = require('@discordjs/voice');
const youtubedl  = require('youtube-dl-exec');
const { spawn }  = require('child_process');
const ffmpegPath = require('ffmpeg-static');
const fs         = require('fs');
const path       = require('path');
const {
  ContainerBuilder,
  TextDisplayBuilder,
  SectionBuilder,
  SeparatorBuilder,
  SeparatorSpacingSize,
  ThumbnailBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  MessageFlags,
} = require('discord.js');

const E = require('../emojis.json');

// ── Yardımcılar ────────────────────────────────────────────────────

function createProgressBar(currentMs, totalMs, size = 17) {
  const filled = E.bar?.filled || E.bar?.default || '▬';
  const empty  = E.bar?.empty  || E.bar?.default || '▬';
  const thumb  = E.bar?.thumb  || '⬤';

  if (!totalMs || isNaN(totalMs) || totalMs === 0) return thumb + empty.repeat(size - 1);

  const pct = Math.min(Math.max(currentMs / totalMs, 0), 1);
  const pos = Math.round((size - 1) * pct);
  return filled.repeat(pos) + thumb + empty.repeat(size - 1 - pos);
}

function buildNowPlayingContainer(track) {
  const thumbnail = new ThumbnailBuilder().setURL(
    track.thumbnail || 'https://i.imgur.com/AfFp7pu.png'
  );

  const infoText = new TextDisplayBuilder().setContent(
    `-# ${E.status.playing} NOW PLAYING\n` +
    `### [${track.title}](${track.url})\n` +
    `-# ${track.requestedBy} · ${track.duration}\n\n` +
    `${createProgressBar(0, track.durationMs)}  \`00:00 / ${track.duration}\``
  );

  const section = new SectionBuilder()
    .addTextDisplayComponents(infoText)
    .setThumbnailAccessory(thumbnail);

  const separator = new SeparatorBuilder()
    .setSpacing(SeparatorSpacingSize.Small)
    .setDivider(true);

  const actionRow = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('btn_skip').setEmoji(E.player.skip).setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId('btn_loop').setEmoji(E.player.loop).setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId('open_controls')
      .setLabel('Open music controls')
      .setEmoji(E.player.controls)
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId('btn_stop').setEmoji(E.player.stop).setStyle(ButtonStyle.Danger)
  );

  return new ContainerBuilder()
    .addSectionComponents(section)
    .addSeparatorComponents(separator)
    .addActionRowComponents(actionRow);
}

// ── GuildQueue ─────────────────────────────────────────────────────

class GuildQueue {
  constructor(client, guildId) {
    this.client     = client;
    this.guildId    = guildId;
    this.tracks     = [];
    this.isPlaying  = false;
    this.loop       = false;
    this.volume     = 100;
    this._autoAdvance = false;

    this.player     = createAudioPlayer();
    this.connection = null;
    this.textChannel = null;

    // ── Şarkı bitince ──────────────────────────────────────────
    this.player.on(AudioPlayerStatus.Idle, () => {
      if (!this.loop) this.tracks.shift();

      if (this.tracks.length > 0) {
        this._autoAdvance = true;
        this.playNext();
      } else {
        // Kuyruk bitti — ayrıl
        this.isPlaying = false;
        if (this.textChannel) {
          this.textChannel.send({
            components: [
              new ContainerBuilder().addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                  `${E.status.stopped} Oynatma listesi bitti, ses kanalından ayrılıyorum.`
                )
              ),
            ],
            flags: MessageFlags.IsComponentsV2,
          });
        }
        if (this.connection) {
          this.connection.destroy();
          this.connection = null;
        }
      }
    });

    this.player.on('error', err => {
      console.error('[Music Player Hata]:', err);
      this.tracks.shift();
      this.playNext();
    });
  }

  // ── Ses kanalına bağlan ──────────────────────────────────────────
  async connect(voiceChannel, textChannel) {
    this.textChannel = textChannel;
    this.connection  = joinVoiceChannel({
      channelId:       voiceChannel.id,
      guildId:         voiceChannel.guild.id,
      adapterCreator:  voiceChannel.guild.voiceAdapterCreator,
    });
    this.connection.subscribe(this.player);
  }

  // ── Sıradaki şarkıyı çal ────────────────────────────────────────
  async playNext() {
    if (this.tracks.length === 0) {
      this.isPlaying = false;
      return;
    }

    this.isPlaying = true;
    const track = this.tracks[0];

    try {
      // 1) yt-dlp ile CDN URL al
      const ytArgs = {
        format:       'bestaudio/best',
        getUrl:       true,
        extractorArgs: 'youtube:player_client=tv_embedded',
      };

      const cookiesPath = path.join(__dirname, '..', 'cookies.txt');
      if (fs.existsSync(cookiesPath)) ytArgs.cookies = cookiesPath;

      let audioUrl = '';
      try {
        const raw = await youtubedl(track.url, ytArgs);
        audioUrl  = (raw || '').toString().trim().split('\n').pop().trim();
      } catch (ytErr) {
        // exit 1 ama stdout'ta URL olabilir (tv_embedded uyarıları)
        const lines = (ytErr.stdout || '').toString().trim().split('\n');
        audioUrl    = lines[lines.length - 1]?.trim() || '';
        if (!audioUrl.startsWith('http')) throw ytErr;
      }

      if (!audioUrl.startsWith('http')) {
        throw new Error(`Geçersiz audio URL: "${audioUrl}"`);
      }

      // 2) ffmpeg → opus pipe
      const ffProc = spawn(ffmpegPath, [
        '-reconnect', '1',
        '-reconnect_streamed', '1',
        '-reconnect_delay_max', '5',
        '-i', audioUrl,
        '-vn',
        '-af', `volume=${this.volume / 100}`,
        '-ar', '48000',
        '-ac', '2',
        '-b:a', '128k',
        '-f', 'opus',
        'pipe:1',
      ], { stdio: ['ignore', 'pipe', 'ignore'] });

      ffProc.on('error', err => console.error('[ffmpeg Hata]:', err.message));

      const resource = createAudioResource(ffProc.stdout, {
        inputType: StreamType.OggOpus,
      });

      this.player.play(resource);

      // Otomatik kuyruk geçişinde Now Playing mesajı gönder
      if (this.textChannel && this._autoAdvance) {
        this.textChannel.send({
          components: [buildNowPlayingContainer(track)],
          flags:      MessageFlags.IsComponentsV2,
        });
      }
      this._autoAdvance = false;

    } catch (err) {
      console.error('[Stream Hatası]:', err);
      if (this.textChannel) {
        this.textChannel.send(`❌ **${track.title}** çalınamadı, sonraki şarkıya geçiliyor.`);
      }
      this.tracks.shift();
      if (this.tracks.length > 0) this.playNext();
      else this.isPlaying = false;
    }
  }
}

// ── Singleton map ──────────────────────────────────────────────────

const queues = new Map();

function getQueue(client, guildId) {
  if (!queues.has(guildId)) queues.set(guildId, new GuildQueue(client, guildId));
  return queues.get(guildId);
}

module.exports = { getQueue };
