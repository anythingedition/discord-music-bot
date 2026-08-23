const {
  SlashCommandBuilder,
  ContainerBuilder,
  TextDisplayBuilder,
  SeparatorBuilder,
  SeparatorSpacingSize,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  MessageFlags,
} = require('discord.js');
const { getQueue } = require('../../utils/playerManager');
const dm = require('../../utils/dataManager');
const E  = require('../../emojis.json');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('favorites')
    .setDescription('Favori şarkı yönetimi.')
    .addSubcommand(sub =>
      sub.setName('add')
        .setDescription('Şu an çalan şarkıyı favorilere ekle.')
    )
    .addSubcommand(sub =>
      sub.setName('remove')
        .setDescription('Favorilerden şarkı kaldır.')
        .addStringOption(o => o.setName('url').setDescription('Şarkı URL').setRequired(true))
    )
    .addSubcommand(sub =>
      sub.setName('list')
        .setDescription('Favori şarkılarını listele.')
    )
    .addSubcommand(sub =>
      sub.setName('play')
        .setDescription('Favorilerini kuyruğa ekle.')
    )
    .addSubcommand(sub =>
      sub.setName('clear')
        .setDescription('Tüm favorileri temizle.')
    ),

  async execute(interaction, client) {
    const sub    = interaction.options.getSubcommand();
    const userId = interaction.user.id;
    const queue  = getQueue(client, interaction.guildId);

    // ── ADD ──────────────────────────────────────────────────
    if (sub === 'add') {
      const current = queue?.tracks[0];
      if (!current) {
        return interaction.reply({
          content: `${E.status.stopped} Şu an çalan bir şarkı yok.`,
          flags: MessageFlags.Ephemeral,
        });
      }

      const ok = dm.addFavorite(userId, current);
      if (!ok) {
        return interaction.reply({
          content: `${E.controls.liked} **${current.title}** zaten favorilerde.`,
          flags: MessageFlags.Ephemeral,
        });
      }

      const text = new TextDisplayBuilder().setContent(
        `${E.controls.liked} **Favorilere Eklendi**\n` +
        `### [${current.title}](${current.url})\n` +
        `-# ${current.duration}`
      );

      return interaction.reply({
        components: [new ContainerBuilder().addTextDisplayComponents(text)],
        flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
      });
    }

    // ── REMOVE ───────────────────────────────────────────────
    if (sub === 'remove') {
      const url = interaction.options.getString('url');
      const ok  = dm.removeFavorite(userId, url);

      return interaction.reply({
        content: ok
          ? `${E.controls.like} Favorilerden kaldırıldı.`
          : `❌ Bu URL favorilerde bulunamadı.`,
        flags: MessageFlags.Ephemeral,
      });
    }

    // ── LIST ─────────────────────────────────────────────────
    if (sub === 'list') {
      const favs = dm.getFavorites(userId);

      if (!favs.length) {
        return interaction.reply({
          content: `${E.controls.like} Henüz favori şarkın yok. \`/favorites add\` ile ekle!`,
          flags: MessageFlags.Ephemeral,
        });
      }

      const lines = favs
        .slice(0, 20)
        .map((t, i) => `**${i + 1}.** [${t.title}](${t.url}) · \`${t.duration}\``)
        .join('\n');

      const header = new TextDisplayBuilder().setContent(
        `${E.controls.liked} **Favorilerim** · ${favs.length} şarkı\n`
      );
      const sep  = new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true);
      const list = new TextDisplayBuilder().setContent(lines + (favs.length > 20 ? `\n-# ... ve ${favs.length - 20} şarkı daha` : ''));

      const sep2 = new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(false);
      const row  = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('fav_play_all').setLabel('Tümünü Çal').setEmoji(E.status.playing).setStyle(ButtonStyle.Success),
        new ButtonBuilder().setCustomId('fav_clear').setLabel('Temizle').setEmoji('🗑️').setStyle(ButtonStyle.Danger),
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
      const favs = dm.getFavorites(userId);
      if (!favs.length) {
        return interaction.reply({
          content: `${E.controls.like} Favori listeniz boş!`,
          flags: MessageFlags.Ephemeral,
        });
      }

      const voiceChannel = interaction.member.voice.channel;
      if (!voiceChannel) {
        return interaction.reply({
          content: `${E.status.stopped} Bir ses kanalına katılmalısın!`,
          flags: MessageFlags.Ephemeral,
        });
      }

      await interaction.reply({ content: `${E.status.loading} Favoriler kuyruğa ekleniyor...` });

      if (!queue.connection) {
        await queue.connect(voiceChannel, interaction.channel);
      }

      // Favorileri kuyruğa ekle
      for (const t of favs) {
        queue.tracks.push({ ...t, requestedBy: interaction.user });
      }

      if (!queue.isPlaying) {
        queue.playNext();
      }

      const text = new TextDisplayBuilder().setContent(
        `${E.controls.liked} **${favs.length} şarkı** kuyruğa eklendi!\n` +
        `-# İlk şarkı: ${favs[0].title}`
      );

      return interaction.editReply({
        content: '',
        components: [new ContainerBuilder().addTextDisplayComponents(text)],
        flags: MessageFlags.IsComponentsV2,
      });
    }

    // ── CLEAR ────────────────────────────────────────────────
    if (sub === 'clear') {
      dm.clearFavorites(userId);
      return interaction.reply({
        content: `🗑️ Tüm favorilerin temizlendi.`,
        flags: MessageFlags.Ephemeral,
      });
    }
  },
};
