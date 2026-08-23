const {
  SlashCommandBuilder,
  ContainerBuilder,
  TextDisplayBuilder,
  SeparatorBuilder,
  SeparatorSpacingSize,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  StringSelectMenuBuilder,
  MessageFlags,
} = require('discord.js');
const youtubedl = require('youtube-dl-exec');
const { getQueue } = require('../../utils/playerManager');
const dm = require('../../utils/dataManager');
const E  = require('../../emojis.json');

function formatDurationSec(sec) {
  if (!sec || isNaN(sec)) return '??:??';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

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
  const info = (raw.entries?.length > 0) ? raw.entries[0] : raw;
  if (!info?.id) throw new Error('Şarkı bulunamadı');
  return {
    title:     info.title || 'Bilinmeyen',
    url:       info.webpage_url || info.url || `https://www.youtube.com/watch?v=${info.id}`,
    duration:  formatDurationSec(info.duration || 0),
    durationMs: (info.duration || 0) * 1000,
    thumbnail: info.thumbnail || info.thumbnails?.slice(-1)[0]?.url || '',
  };
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('playlist')
    .setDescription('Playlist yönetimi.')
    .addSubcommand(sub =>
      sub.setName('create')
        .setDescription('Yeni playlist oluştur.')
        .addStringOption(o => o.setName('ad').setDescription('Playlist adı').setRequired(true))
    )
    .addSubcommand(sub =>
      sub.setName('add')
        .setDescription('Playlist\'e şarkı ekle.')
        .addStringOption(o => o.setName('liste').setDescription('Playlist adı').setRequired(true))
        .addStringOption(o => o.setName('sarki').setDescription('Şarkı adı veya URL').setRequired(true))
    )
    .addSubcommand(sub =>
      sub.setName('remove')
        .setDescription('Playlist\'ten şarkı kaldır.')
        .addStringOption(o => o.setName('liste').setDescription('Playlist adı').setRequired(true))
        .addStringOption(o => o.setName('url').setDescription('Şarkı URL\'si').setRequired(true))
    )
    .addSubcommand(sub =>
      sub.setName('delete')
        .setDescription('Playlist\'i sil.')
        .addStringOption(o => o.setName('liste').setDescription('Playlist adı').setRequired(true))
    )
    .addSubcommand(sub =>
      sub.setName('list')
        .setDescription('Playlistlerini listele.')
    )
    .addSubcommand(sub =>
      sub.setName('view')
        .setDescription('Bir playlistin şarkılarını göster.')
        .addStringOption(o => o.setName('liste').setDescription('Playlist adı').setRequired(true))
    )
    .addSubcommand(sub =>
      sub.setName('play')
        .setDescription('Bir playlisti kuyruğa ekle.')
        .addStringOption(o => o.setName('liste').setDescription('Playlist adı').setRequired(true))
    ),

  async execute(interaction, client) {
    const sub    = interaction.options.getSubcommand();
    const userId = interaction.user.id;
    const queue  = getQueue(client, interaction.guildId);

    // ── CREATE ───────────────────────────────────────────────
    if (sub === 'create') {
      const name = interaction.options.getString('ad');
      const ok   = dm.createPlaylist(userId, name);

      if (!ok) {
        return interaction.reply({
          content: `❌ **${name}** adında bir playlist zaten var.`,
          flags: MessageFlags.Ephemeral,
        });
      }

      const text = new TextDisplayBuilder().setContent(
        `${E.music.queue} **Playlist Oluşturuldu!**\n` +
        `### ${name}\n` +
        `-# \`/playlist add ${name} <şarkı>\` ile şarkı ekle`
      );

      return interaction.reply({
        components: [new ContainerBuilder().addTextDisplayComponents(text)],
        flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
      });
    }

    // ── ADD ──────────────────────────────────────────────────
    if (sub === 'add') {
      const name  = interaction.options.getString('liste');
      const query = interaction.options.getString('sarki');

      await interaction.reply({ content: `${E.status.loading} Şarkı aranıyor...`, flags: MessageFlags.Ephemeral });

      let meta;
      try {
        meta = await fetchTrackMeta(query);
      } catch (err) {
        return interaction.editReply({ content: `❌ Şarkı bulunamadı: \`${err.message?.slice(0, 150)}\`` });
      }

      const result = dm.addToPlaylist(userId, name, meta);

      if (result === 'notfound') return interaction.editReply({ content: `❌ **${name}** adında bir playlist yok. Önce \`/playlist create ${name}\` dene.` });
      if (result === 'exists')   return interaction.editReply({ content: `${E.music.queue} Bu şarkı zaten **${name}** listesinde.` });

      const text = new TextDisplayBuilder().setContent(
        `${E.music.add} **Playlist\'e Eklendi**\n` +
        `### [${meta.title}](${meta.url})\n` +
        `-# ${name} · ${meta.duration}`
      );

      return interaction.editReply({
        content: '',
        components: [new ContainerBuilder().addTextDisplayComponents(text)],
        flags: MessageFlags.IsComponentsV2,
      });
    }

    // ── REMOVE ───────────────────────────────────────────────
    if (sub === 'remove') {
      const name = interaction.options.getString('liste');
      const url  = interaction.options.getString('url');
      const ok   = dm.removeFromPlaylist(userId, name, url);

      return interaction.reply({
        content: ok
          ? `${E.music.queue} Şarkı **${name}** listesinden kaldırıldı.`
          : `❌ Şarkı bu listede bulunamadı.`,
        flags: MessageFlags.Ephemeral,
      });
    }

    // ── DELETE ───────────────────────────────────────────────
    if (sub === 'delete') {
      const name = interaction.options.getString('liste');
      const ok   = dm.deletePlaylist(userId, name);

      return interaction.reply({
        content: ok
          ? `🗑️ **${name}** playlisti silindi.`
          : `❌ **${name}** adında bir playlist yok.`,
        flags: MessageFlags.Ephemeral,
      });
    }

    // ── LIST ─────────────────────────────────────────────────
    if (sub === 'list') {
      const lists = dm.getPlaylists(userId);
      const keys  = Object.keys(lists);

      if (!keys.length) {
        return interaction.reply({
          content: `${E.music.queue} Henüz playlistin yok. \`/playlist create <ad>\` ile oluştur!`,
          flags: MessageFlags.Ephemeral,
        });
      }

      const lines = keys.map(k => {
        const pl = lists[k];
        return `**${pl.name}** · ${pl.tracks.length} şarkı`;
      }).join('\n');

      const header = new TextDisplayBuilder().setContent(`${E.music.queue} **Playlistlerim** · ${keys.length} liste`);
      const sep    = new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true);
      const list   = new TextDisplayBuilder().setContent(lines);

      return interaction.reply({
        components: [
          new ContainerBuilder()
            .addTextDisplayComponents(header)
            .addSeparatorComponents(sep)
            .addTextDisplayComponents(list),
        ],
        flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
      });
    }

    // ── VIEW ─────────────────────────────────────────────────
    if (sub === 'view') {
      const name = interaction.options.getString('liste');
      const pl   = dm.getPlaylist(userId, name);

      if (!pl) {
        return interaction.reply({
          content: `❌ **${name}** adında bir playlist yok.`,
          flags: MessageFlags.Ephemeral,
        });
      }

      if (!pl.tracks.length) {
        return interaction.reply({
          content: `${E.music.queue} **${pl.name}** boş. \`/playlist add ${name} <şarkı>\` ile ekle!`,
          flags: MessageFlags.Ephemeral,
        });
      }

      const lines = pl.tracks
        .slice(0, 20)
        .map((t, i) => `**${i + 1}.** [${t.title}](${t.url}) · \`${t.duration}\``)
        .join('\n');

      const header = new TextDisplayBuilder().setContent(`${E.music.queue} **${pl.name}** · ${pl.tracks.length} şarkı`);
      const sep    = new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true);
      const list   = new TextDisplayBuilder().setContent(lines + (pl.tracks.length > 20 ? `\n-# ... ve ${pl.tracks.length - 20} şarkı daha` : ''));
      const sep2   = new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(false);

      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(`pl_play_${pl.name.toLowerCase()}`)
          .setLabel('Tümünü Çal')
          .setEmoji(E.status.playing)
          .setStyle(ButtonStyle.Success),
        new ButtonBuilder()
          .setCustomId(`pl_delete_${pl.name.toLowerCase()}`)
          .setLabel('Sil')
          .setEmoji('🗑️')
          .setStyle(ButtonStyle.Danger),
      );

      return interaction.reply({
        components: [
          new ContainerBuilder()
            .addTextDisplayComponents(header)
            .addSeparatorComponents(sep)
            .addTextDisplayComponents(list)
            .addSeparatorComponents(sep2)
            .addActionRowComponents(row),
        ],
        flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
      });
    }

    // ── PLAY ─────────────────────────────────────────────────
    if (sub === 'play') {
      const name = interaction.options.getString('liste');
      const pl   = dm.getPlaylist(userId, name);

      if (!pl) return interaction.reply({ content: `❌ **${name}** adında bir playlist yok.`, flags: MessageFlags.Ephemeral });
      if (!pl.tracks.length) return interaction.reply({ content: `${E.music.queue} **${pl.name}** boş!`, flags: MessageFlags.Ephemeral });

      const voiceChannel = interaction.member.voice.channel;
      if (!voiceChannel) return interaction.reply({ content: `${E.status.stopped} Bir ses kanalına katılmalısın!`, flags: MessageFlags.Ephemeral });

      await interaction.reply({ content: `${E.status.loading} **${pl.name}** kuyruğa ekleniyor...` });

      if (!queue.connection) await queue.connect(voiceChannel, interaction.channel);

      for (const t of pl.tracks) {
        queue.tracks.push({ ...t, requestedBy: interaction.user });
      }

      if (!queue.isPlaying) queue.playNext();

      const text = new TextDisplayBuilder().setContent(
        `${E.music.queue} **${pl.name}** · ${pl.tracks.length} şarkı kuyruğa eklendi!\n` +
        `-# İlk şarkı: ${pl.tracks[0].title}`
      );

      return interaction.editReply({
        content: '',
        components: [new ContainerBuilder().addTextDisplayComponents(text)],
        flags: MessageFlags.IsComponentsV2,
      });
    }
  },
};
