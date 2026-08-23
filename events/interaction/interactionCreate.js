const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  TextDisplayBuilder,
  SectionBuilder,
  SeparatorBuilder,
  SeparatorSpacingSize,
  MessageFlags,
} = require('discord.js');
const { getQueue } = require('../../utils/playerManager');
const dm = require('../../utils/dataManager');
const E  = require('../../emojis.json');

function formatTime(ms) {
  if (!ms || isNaN(ms)) return '00:00';
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
}

function createProgressBar(currentMs, totalMs, size = 17) {
  const filled = E.bar?.filled  || E.bar?.default || '▬';
  const empty  = E.bar?.empty   || E.bar?.default || '▬';
  const thumb  = E.bar?.thumb   || '⬤';

  if (!totalMs || isNaN(totalMs) || totalMs === 0) {
    return thumb + empty.repeat(size - 1);
  }
  const pct  = Math.min(Math.max(currentMs / totalMs, 0), 1);
  const pos  = Math.round((size - 1) * pct);
  return filled.repeat(pos) + thumb + empty.repeat(size - 1 - pos);
}

/**
 * Controls paneli — Playback / Music / Controls / Library
 */
function buildControlsContainer(currentTrack, currentMs, isLiked = false, isLooped = false) {
  const bar       = createProgressBar(currentMs, currentTrack?.durationMs || 0);
  const timeText  = currentTrack
    ? `${bar}  \`${formatTime(currentMs)} / ${currentTrack.duration}\``
    : '`Şu an çalan bir şarkı yok`';

  const headerText = new TextDisplayBuilder().setContent(
    currentTrack
      ? `${E.status.playing} **${currentTrack.title}**\n-# ${timeText}`
      : `-# ${E.status.stopped} Şu an çalan bir şarkı yok`
  );

  const divider  = () => new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true);
  const spacer   = () => new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(false);

  // ── Playback ──────────────────────────────────────────────
  const playbackLabel = new TextDisplayBuilder().setContent('**Playback**');
  const rowPlayback = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('btn_prev').setEmoji(E.player.prev).setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId('btn_pause').setEmoji(E.player.pause).setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId('btn_skip').setEmoji(E.player.skip).setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId('btn_stop').setEmoji(E.player.stop).setStyle(ButtonStyle.Danger)
  );

  // ── Music ─────────────────────────────────────────────────
  const musicLabel = new TextDisplayBuilder().setContent('**Music**');
  const rowMusic = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('btn_queue').setEmoji(E.music.queue).setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId('btn_lyrics').setEmoji(E.music.lyrics).setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId('btn_add').setEmoji(E.music.add).setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId('btn_search').setEmoji(E.music.search).setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId('btn_nowplaying').setEmoji(E.music.nowplaying).setStyle(ButtonStyle.Secondary)
  );

  // ── Controls ──────────────────────────────────────────────
  const controlsLabel = new TextDisplayBuilder().setContent('**Controls**');
  const rowControls = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId('btn_like')
      .setEmoji(isLiked ? E.controls.liked : E.controls.like)
      .setStyle(isLiked ? ButtonStyle.Danger : ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId('btn_vol_up').setEmoji(E.controls.volUp).setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId('btn_vol_down').setEmoji(E.controls.volDown).setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId('btn_loop').setEmoji(E.player.loop).setStyle(isLooped ? ButtonStyle.Primary : ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId('btn_filter').setEmoji(E.controls.filter).setStyle(ButtonStyle.Secondary)
  );

  // ── Library ───────────────────────────────────────────────
  const libraryLabel = new TextDisplayBuilder().setContent('**Library**');
  const rowLibrary = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('btn_saved').setEmoji(E.library.saved).setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId('btn_history').setEmoji(E.library.history).setStyle(ButtonStyle.Secondary)
  );

  return new ContainerBuilder()
    .addTextDisplayComponents(headerText)
    .addSeparatorComponents(divider())
    .addTextDisplayComponents(playbackLabel)
    .addActionRowComponents(rowPlayback)
    .addSeparatorComponents(spacer())
    .addTextDisplayComponents(musicLabel)
    .addActionRowComponents(rowMusic)
    .addSeparatorComponents(spacer())
    .addTextDisplayComponents(controlsLabel)
    .addActionRowComponents(rowControls)
    .addSeparatorComponents(spacer())
    .addTextDisplayComponents(libraryLabel)
    .addActionRowComponents(rowLibrary);
}

module.exports = {
  name: 'interactionCreate',
  async execute(interaction, client) {
    // ── Slash komutları ──────────────────────────────────────
    if (interaction.isChatInputCommand()) {
      const command = client.commands.get(interaction.commandName);
      if (!command) return;

      try {
        await command.execute(interaction, client);
      } catch (error) {
        console.error(error);
        const replyOptions = { content: 'Komut calistirilirken bir hata olustu!', flags: MessageFlags.Ephemeral };
        if (interaction.replied || interaction.deferred) {
          await interaction.followUp(replyOptions);
        } else {
          await interaction.reply(replyOptions);
        }
      }
      return;
    }

    // ── Buton etkileşimleri ──────────────────────────────────
    if (interaction.isButton()) {
      const queue = getQueue(client, interaction.guildId);

      // ── "Open music controls" ──────────────────────────────
      if (interaction.customId === 'open_controls') {
        const currentTrack = queue?.tracks[0] || null;
        const currentMs    = queue?.player?.state?.resource?.playbackDuration || 0;
        const isLiked      = currentTrack
          ? dm.getFavorites(interaction.user.id).some(f => f.url === currentTrack.url)
          : false;
        const isLooped     = queue?.loop || false;

        const container = buildControlsContainer(currentTrack, currentMs, isLiked, isLooped);

        return interaction.reply({
          components: [container],
          flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2,
        });
      }

      // ── Playback butonları ─────────────────────────────────
      if (interaction.customId === 'btn_skip') {
        if (!queue?.isPlaying) return interaction.reply({ content: `${E.status.stopped} Çalan şarkı yok.`, flags: MessageFlags.Ephemeral });
        queue.player.stop();
        return interaction.reply({ content: `${E.player.skip} Şarkı geçildi!`, flags: MessageFlags.Ephemeral });
      }

      if (interaction.customId === 'btn_pause') {
        if (!queue?.isPlaying) return interaction.reply({ content: `${E.status.stopped} Çalan şarkı yok.`, flags: MessageFlags.Ephemeral });
        const isPaused = queue.player.state.status === 'paused';
        if (isPaused) {
          queue.player.unpause();
          return interaction.reply({ content: `${E.status.playing} Şarkı devam ettirildi.`, flags: MessageFlags.Ephemeral });
        } else {
          queue.player.pause();
          return interaction.reply({ content: `${E.status.paused} Şarkı duraklatıldı.`, flags: MessageFlags.Ephemeral });
        }
      }

      if (interaction.customId === 'btn_stop') {
        if (!queue?.isPlaying) return interaction.reply({ content: `${E.status.stopped} Çalan şarkı yok.`, flags: MessageFlags.Ephemeral });
        queue.tracks.length = 0;
        queue.player.stop();
        if (queue.connection) {
          queue.connection.destroy();
          queue.connection = null;
        }
        queue.isPlaying = false;
        return interaction.reply({ content: `${E.player.stop} Oynatma durduruldu ve ses kanalından ayrıldım.`, flags: MessageFlags.Ephemeral });
      }

      if (interaction.customId === 'btn_loop') {
        if (!queue) return interaction.reply({ content: 'Aktif kuyruk yok.', flags: MessageFlags.Ephemeral });
        queue.loop = !queue.loop;

        // Eğer Controls panelinden geliyorsa container'ı güncelle
        const current   = queue?.tracks[0] || null;
        const currentMs = queue?.player?.state?.resource?.playbackDuration || 0;
        const isLiked   = current
          ? dm.getFavorites(interaction.user.id).some(f => f.url === current.url)
          : false;
        const updated   = buildControlsContainer(current, currentMs, isLiked, queue.loop);

        // interaction.message varsa update, yoksa (nowplaying'den geliyorsa) reply
        try {
          return await interaction.update({
            components: [updated],
            flags: MessageFlags.IsComponentsV2,
          });
        } catch {
          return interaction.reply({
            content: queue.loop
              ? `${E.player.loop} Döngü **açıldı**.`
              : `${E.player.loop} Döngü **kapatıldı**.`,
            flags: MessageFlags.Ephemeral,
          });
        }
      }

      if (interaction.customId === 'btn_vol_up') {
        if (!queue) return interaction.reply({ content: 'Aktif kuyruk yok.', flags: MessageFlags.Ephemeral });
        queue.volume = Math.min(200, queue.volume + 10);
        return interaction.reply({ content: `${E.controls.volUp} Ses: **%${queue.volume}**\n-# Yeni ses bir sonraki şarkıda uygulanır.`, flags: MessageFlags.Ephemeral });
      }

      if (interaction.customId === 'btn_vol_down') {
        if (!queue) return interaction.reply({ content: 'Aktif kuyruk yok.', flags: MessageFlags.Ephemeral });
        queue.volume = Math.max(0, queue.volume - 10);
        return interaction.reply({ content: `${E.controls.volDown} Ses: **%${queue.volume}**\n-# Yeni ses bir sonraki şarkıda uygulanır.`, flags: MessageFlags.Ephemeral });
      }

      // ── Favori butonu (Controls panelinden) ───────────────────
      if (interaction.customId === 'btn_like') {
        const current = queue?.tracks[0];
        if (!current) return interaction.reply({ content: `${E.status.stopped} Çalan şarkı yok.`, flags: MessageFlags.Ephemeral });

        const favs    = dm.getFavorites(interaction.user.id);
        const already = favs.some(f => f.url === current.url);

        if (already) {
          // Zaten favoride → kaldır
          dm.removeFavorite(interaction.user.id, current.url);
        } else {
          // Favoriye ekle
          dm.addFavorite(interaction.user.id, current);
        }

        const newIsLiked = !already;
        const currentMs  = queue?.player?.state?.resource?.playbackDuration || 0;
        const isLooped   = queue?.loop || false;

        // Controls container'ını güncelle (buton rengi değişsin)
        const updated = buildControlsContainer(current, currentMs, newIsLiked, isLooped);

        return interaction.update({
          components: [updated],
          flags: MessageFlags.IsComponentsV2,
        });
      }

      // ── Favori: Tümünü Çal ─────────────────────────────────────
      if (interaction.customId === 'fav_play_all') {
        const favs = dm.getFavorites(interaction.user.id);
        if (!favs.length) return interaction.reply({ content: `${E.controls.like} Favori listeniz boş!`, flags: MessageFlags.Ephemeral });

        const voiceChannel = interaction.member.voice.channel;
        if (!voiceChannel) return interaction.reply({ content: `${E.status.stopped} Bir ses kanalına katılmalısın!`, flags: MessageFlags.Ephemeral });

        if (!queue.connection) await queue.connect(voiceChannel, interaction.channel);
        for (const t of favs) queue.tracks.push({ ...t, requestedBy: interaction.user });
        if (!queue.isPlaying) queue.playNext();

        return interaction.reply({ content: `${E.controls.liked} ${favs.length} favori şarkı kuyruğa eklendi!`, flags: MessageFlags.Ephemeral });
      }

      // ── Favori: Temizle ────────────────────────────────────────
      if (interaction.customId === 'fav_clear') {
        dm.clearFavorites(interaction.user.id);
        return interaction.reply({ content: '🗑️ Favorilerin temizlendi.', flags: MessageFlags.Ephemeral });
      }

      // ── Playlist: Tümünü Çal (pl_play_<key>) ──────────────────
      if (interaction.customId.startsWith('pl_play_')) {
        const key = interaction.customId.slice(8);
        const pl  = dm.getPlaylist(interaction.user.id, key);
        if (!pl?.tracks.length) return interaction.reply({ content: `${E.music.queue} Playlist boş!`, flags: MessageFlags.Ephemeral });

        const voiceChannel = interaction.member.voice.channel;
        if (!voiceChannel) return interaction.reply({ content: `${E.status.stopped} Bir ses kanalına katılmalısın!`, flags: MessageFlags.Ephemeral });

        if (!queue.connection) await queue.connect(voiceChannel, interaction.channel);
        for (const t of pl.tracks) queue.tracks.push({ ...t, requestedBy: interaction.user });
        if (!queue.isPlaying) queue.playNext();

        return interaction.reply({ content: `${E.music.queue} **${pl.name}** · ${pl.tracks.length} şarkı kuyruğa eklendi!`, flags: MessageFlags.Ephemeral });
      }

      // ── Playlist: Sil (pl_delete_<key>) ───────────────────────
      if (interaction.customId.startsWith('pl_delete_')) {
        const key = interaction.customId.slice(10);
        const pl  = dm.getPlaylist(interaction.user.id, key);
        dm.deletePlaylist(interaction.user.id, key);
        return interaction.reply({ content: `🗑️ **${pl?.name || key}** playlisti silindi.`, flags: MessageFlags.Ephemeral });
      }

      // ── Now Playing butonu ─────────────────────────────────────
      if (interaction.customId === 'btn_nowplaying') {
        const current = queue?.tracks[0];
        if (!current) return interaction.reply({ content: `${E.status.stopped} Çalan şarkı yok.`, flags: MessageFlags.Ephemeral });
        const { buildNowPlayingContainer } = require('../../commands/music/play');
        const container = buildNowPlayingContainer(current, queue);
        return interaction.reply({ components: [container], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
      }

      // ── Kuyruk görüntüle ──────────────────────────────────────
      if (interaction.customId === 'btn_queue') {
        if (!queue?.tracks.length) return interaction.reply({ content: `${E.music.queue} Kuyruk boş.`, flags: MessageFlags.Ephemeral });
        const lines = queue.tracks.slice(0, 15).map((t, i) =>
          `**${i + 1}.** [${t.title}](${t.url}) · \`${t.duration}\``
        ).join('\n');
        const text = new TextDisplayBuilder().setContent(
          `${E.music.queue} **Kuyruk** · ${queue.tracks.length} şarkı\n\n${lines}` +
          (queue.tracks.length > 15 ? `\n\n-# ... ve ${queue.tracks.length - 15} şarkı daha` : '')
        );
        return interaction.reply({
          components: [new ContainerBuilder().addTextDisplayComponents(text)],
          flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
        });
      }

      // Henüz implemente edilmemiş butonlar için genel yanıt
      const unimplemented = ['btn_prev', 'btn_filter', 'btn_lyrics', 'btn_add', 'btn_search', 'btn_saved', 'btn_history'];
      if (unimplemented.includes(interaction.customId)) {
        return interaction.reply({ content: '🚧 Bu özellik henüz yapım aşamasında.', flags: MessageFlags.Ephemeral });
      }
    }
  }
};