const {
  SlashCommandBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  StringSelectMenuBuilder,
  ContainerBuilder,
  TextDisplayBuilder,
  SectionBuilder,
  SeparatorBuilder,
  SeparatorSpacingSize,
  ThumbnailBuilder,
  MessageFlags,
} = require('discord.js');
const youtubedl = require('youtube-dl-exec');
const { getQueue } = require('../../utils/playerManager');
const E = require('../../emojis.json');

function formatTime(ms) {
  if (!ms || isNaN(ms)) return '00:00';
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
}

function formatDurationSec(sec) {
  if (!sec || isNaN(sec)) return '??:??';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

function createProgressBar(currentMs, totalMs, size = 17) {
  const filled = E.bar?.filled || E.bar?.default || '▬';
  const empty  = E.bar?.empty  || E.bar?.default || '▬';
  const thumb  = E.bar?.thumb  || '⬤';

  if (!totalMs || isNaN(totalMs) || totalMs === 0) return thumb + empty.repeat(size - 1);

  const pct = Math.min(Math.max(currentMs / totalMs, 0), 1);
  const pos = Math.round((size - 1) * pct);
  return filled.repeat(pos) + thumb + empty.repeat(size - 1 - pos);
}

/**
 * Direkt URL veya tek sonuç için meta çeker (ytsearch1:)
 */
async function fetchTrackMeta(query) {
  const isUrl = /^https?:\/\//i.test(query);
  const target = isUrl ? query : `ytsearch1:${query}`;

  const raw = await youtubedl(target, {
    dumpSingleJson: true,
    noWarnings: true,
    noCallHome: true,
    skipDownload: true,
    extractorArgs: 'youtube:player_client=tv_embedded',
  });

  const info = (raw.entries && raw.entries.length > 0) ? raw.entries[0] : raw;
  if (!info || !info.id) throw new Error(`Sonuç bulunamadı: ${query}`);

  const durationSec = info.duration || 0;

  const thumbnail =
    info.thumbnail ||
    (info.thumbnails && info.thumbnails.length > 0
      ? info.thumbnails[info.thumbnails.length - 1].url
      : '');

  return {
    title:      info.title || 'Bilinmeyen Şarkı',
    url:        info.webpage_url || info.url || `https://www.youtube.com/watch?v=${info.id}`,
    thumbnail,
    duration:   formatDurationSec(durationSec),
    durationMs: durationSec * 1000,
  };
}

/**
 * 5 arama sonucu döndürür — her biri {title, url, duration, channel} içerir
 */
async function fetchSearchResults(query, limit = 5) {
  const raw = await youtubedl(`ytsearch${limit}:${query}`, {
    dumpSingleJson: true,
    noWarnings: true,
    noCallHome: true,
    skipDownload: true,
    extractorArgs: 'youtube:player_client=tv_embedded',
  });

  const entries = raw.entries || (raw.id ? [raw] : []);
  if (!entries.length) throw new Error(`Arama sonucu bulunamadı: ${query}`);

  return entries.slice(0, limit).map((info, i) => ({
    index:    i + 1,
    title:    (info.title || 'Bilinmeyen').slice(0, 90),
    url:      info.webpage_url || info.url || `https://www.youtube.com/watch?v=${info.id}`,
    duration: formatDurationSec(info.duration || 0),
    channel:  (info.uploader || info.channel || 'Bilinmeyen Kanal').slice(0, 50),
    thumbnail: info.thumbnail || (info.thumbnails?.slice(-1)[0]?.url) || '',
  }));
}

function buildNowPlayingContainer(track, queue) {
  const currentMs = queue?.player?.state?.resource?.playbackDuration || 0;
  const bar       = createProgressBar(currentMs, track.durationMs);
  const timeNow   = formatTime(currentMs);
  const timeTotal = track.duration || '00:00';

  const thumbnail = new ThumbnailBuilder().setURL(
    track.thumbnail || 'https://i.imgur.com/AfFp7pu.png'
  );

  const infoText = new TextDisplayBuilder().setContent(
    `-# ${E.status.playing} NOW PLAYING\n` +
    `### [${track.title}](${track.url})\n` +
    `-# ${track.requestedBy} · ${timeTotal}\n\n` +
    `${bar}  \`${timeNow} / ${timeTotal}\``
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

/**
 * Arama sonuçlarını Components V2 Container + SelectMenu olarak döndürür.
 * Components V2'de ActionRow içine SelectMenu koyulur.
 */
function buildSearchContainer(results, query) {
  const headerText = new TextDisplayBuilder().setContent(
    `${E.music.search} **"${query}"** için sonuçlar\n-# Aşağıdan bir şarkı seç (30 saniye)`
  );

  const separator = new SeparatorBuilder()
    .setSpacing(SeparatorSpacingSize.Small)
    .setDivider(true);

  // Her sonuç için satır listesi
  const listLines = results.map(r =>
    `**${r.index}.** ${r.title}\n-# ${r.channel} · \`${r.duration}\``
  ).join('\n\n');

  const listText = new TextDisplayBuilder().setContent(listLines);

  const sep2 = new SeparatorBuilder()
    .setSpacing(SeparatorSpacingSize.Small)
    .setDivider(false);

  // SelectMenu — value olarak URL kullanıyoruz (maks 100 karakter)
  const selectMenu = new StringSelectMenuBuilder()
    .setCustomId('search_select')
    .setPlaceholder('Bir şarkı seç...')
    .addOptions(
      results.map(r => ({
        label: r.title.slice(0, 100),
        description: `${r.channel} · ${r.duration}`.slice(0, 100),
        value: r.url.slice(0, 100),
        emoji: E.music.nowplaying,
      }))
    );

  const actionRow = new ActionRowBuilder().addComponents(selectMenu);

  return new ContainerBuilder()
    .addTextDisplayComponents(headerText)
    .addSeparatorComponents(separator)
    .addTextDisplayComponents(listText)
    .addSeparatorComponents(sep2)
    .addActionRowComponents(actionRow);
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('play')
    .setDescription('Bir şarkı aratır veya bağlantıdan çalar.')
    .addStringOption(option =>
      option.setName('sarki')
        .setDescription('Şarkı adı veya YouTube URL')
        .setRequired(true)
    ),

  buildNowPlayingContainer,

  async execute(interaction, client) {
    const query        = interaction.options.getString('sarki');
    const voiceChannel = interaction.member.voice.channel;

    if (!voiceChannel) {
      return interaction.reply({
        content: `${E.status.stopped} Bir ses kanalına katılmalısın!`,
        flags: MessageFlags.Ephemeral,
      });
    }

    const isUrl = /^https?:\/\//i.test(query);

    // ── Direkt URL → hemen çal ──────────────────────────────
    if (isUrl) {
      await interaction.reply({
        content: `${E.status.loading} Yükleniyor...`,
      });

      try {
        const meta  = await fetchTrackMeta(query);
        const queue = getQueue(client, interaction.guildId);
        const track = { ...meta, requestedBy: interaction.user };

        if (!queue.connection) {
          await queue.connect(voiceChannel, interaction.channel);
        }

        queue.tracks.push(track);

        if (!queue.isPlaying) {
          queue.playNext();

          await interaction.editReply({ content: `${E.status.playing} Çalınıyor: \`${track.title}\`` });
          await interaction.channel.send({
            components: [buildNowPlayingContainer(track, queue)],
            flags: MessageFlags.IsComponentsV2,
          });
        } else {
          const pos = queue.tracks.length;
          const addedText = new TextDisplayBuilder().setContent(
            `${E.music.queue} **Sıraya Eklendi** · #${pos}\n` +
            `### [${track.title}](${track.url})\n` +
            `-# ${track.requestedBy} · ${track.duration}`
          );
          await interaction.editReply({ content: `${E.music.queue} Sıraya eklendi: \`${track.title}\`` });
          await interaction.channel.send({
            components: [new ContainerBuilder().addTextDisplayComponents(addedText)],
            flags: MessageFlags.IsComponentsV2,
          });
        }
      } catch (err) {
        console.error('[play.js URL Hata]:', err);
        return interaction.editReply({
          content: `❌ Yüklenirken hata oluştu.\n\`\`\`${err.message?.slice(0, 200)}\`\`\``,
        });
      }
      return;
    }

    // ── Arama → 5 sonuç listele ─────────────────────────────
    await interaction.reply({
      content: `${E.status.loading} **${query}** aranıyor...`,
    });

    let results;
    try {
      results = await fetchSearchResults(query, 5);
    } catch (err) {
      console.error('[play.js Arama Hata]:', err);
      return interaction.editReply({
        content: `❌ Arama sonucu bulunamadı.\n\`\`\`${err.message?.slice(0, 200)}\`\`\``,
      });
    }

    // Components V2 container ile sonuçları göster
    const container = buildSearchContainer(results, query);

    // İlk reply'i düzenleyemeyiz (components v2 flag farklı), followUp ile gönder
    await interaction.editReply({ content: `${E.music.search} Sonuçlar listelendi, bir şarkı seç:` });

    const searchMsg = await interaction.channel.send({
      components: [container],
      flags: MessageFlags.IsComponentsV2,
    });

    // 30 saniye timeout — seçim yapılmazsa mesajı devre dışı bırak
    const timeout = setTimeout(async () => {
      try {
        const disabledMenu = new StringSelectMenuBuilder()
          .setCustomId('search_select_disabled')
          .setPlaceholder('Süre doldu — seçim iptal edildi.')
          .setDisabled(true)
          .addOptions([{ label: 'Süre doldu', value: 'expired' }]);

        const disabledRow = new ActionRowBuilder().addComponents(disabledMenu);

        const expiredText = new TextDisplayBuilder().setContent(
          `${E.status.stopped} **"${query}"** araması zaman aşımına uğradı.`
        );

        await searchMsg.edit({
          components: [
            new ContainerBuilder()
              .addTextDisplayComponents(expiredText)
              .addActionRowComponents(disabledRow),
          ],
          flags: MessageFlags.IsComponentsV2,
        });
      } catch (_) { /* mesaj silinmiş olabilir */ }
    }, 30_000);

    // Collector'ı interactionCreate.js'e bırakmıyoruz,
    // direkt burada channel collector ile yakala
    const filter = (i) =>
      i.isStringSelectMenu() &&
      i.customId === 'search_select' &&
      i.user.id === interaction.user.id;

    const collector = interaction.channel.createMessageComponentCollector({
      filter,
      max: 1,
      time: 30_000,
    });

    collector.on('collect', async (selectInteraction) => {
      clearTimeout(timeout);

      const selectedUrl = selectInteraction.values[0];

      // Seçilen şarkının meta bilgisini results'tan al (yt-dlp çağırmadan)
      const selected = results.find(r => r.url === selectedUrl);

      await selectInteraction.deferUpdate();

      // Mesajı "seçildi" olarak güncelle
      const selectedText = new TextDisplayBuilder().setContent(
        `${E.status.playing} **${selected?.title || selectedUrl}** seçildi, yükleniyor...`
      );
      await searchMsg.edit({
        components: [new ContainerBuilder().addTextDisplayComponents(selectedText)],
        flags: MessageFlags.IsComponentsV2,
      });

      try {
        // Tam meta çek (durationMs vb. için)
        const meta  = await fetchTrackMeta(selectedUrl);
        const queue = getQueue(client, interaction.guildId);
        const track = { ...meta, requestedBy: interaction.user };

        if (!queue.connection) {
          await queue.connect(voiceChannel, interaction.channel);
        }

        queue.tracks.push(track);

        if (!queue.isPlaying) {
          queue.playNext();

          await searchMsg.edit({
            components: [buildNowPlayingContainer(track, queue)],
            flags: MessageFlags.IsComponentsV2,
          });
        } else {
          const pos = queue.tracks.length;
          const addedText = new TextDisplayBuilder().setContent(
            `${E.music.queue} **Sıraya Eklendi** · #${pos}\n` +
            `### [${track.title}](${track.url})\n` +
            `-# ${track.requestedBy} · ${track.duration}`
          );
          await searchMsg.edit({
            components: [new ContainerBuilder().addTextDisplayComponents(addedText)],
            flags: MessageFlags.IsComponentsV2,
          });
        }
      } catch (err) {
        console.error('[play.js Seçim Hata]:', err);
        const errText = new TextDisplayBuilder().setContent(
          `❌ Şarkı yüklenirken hata oluştu: \`${err.message?.slice(0, 150)}\``
        );
        await searchMsg.edit({
          components: [new ContainerBuilder().addTextDisplayComponents(errText)],
          flags: MessageFlags.IsComponentsV2,
        }).catch(() => {});
      }
    });

    collector.on('end', (collected) => {
      if (collected.size === 0) {
        // timeout zaten mesajı güncelledi
      }
    });
  },
};
