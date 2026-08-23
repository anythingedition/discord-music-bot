const {
  SlashCommandBuilder,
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
const { getQueue } = require('../../utils/playerManager');
const E = require('../../emojis.json');

function formatTime(ms) {
  if (!ms || isNaN(ms)) return '00:00';
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
}

function createProgressBar(currentMs, totalMs, size = 17) {
  const filled = E.bar?.filled  || '━';
  const empty  = E.bar?.empty   || '─';
  const thumb  = E.bar?.thumb   || '⬤';

  if (!totalMs || totalMs === 0) return thumb + empty.repeat(size - 1);
  const pct = Math.min(Math.max(currentMs / totalMs, 0), 1);
  const pos = Math.round((size - 1) * pct);
  return filled.repeat(pos) + thumb + empty.repeat(size - 1 - pos);
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('nowplaying')
    .setDescription('Şu an çalan şarkıyı gösterir.'),

  async execute(interaction, client) {
    const queue = getQueue(client, interaction.guildId);
    const track = queue?.tracks[0];

    if (!track) {
      return interaction.reply({
        content: `${E.status.stopped} Şu an çalan bir şarkı yok.`,
        flags: MessageFlags.Ephemeral,
      });
    }

    const currentMs = queue.player?.state?.resource?.playbackDuration || 0;
    const bar       = createProgressBar(currentMs, track.durationMs);
    const timeNow   = formatTime(currentMs);
    const status    = queue.player.state.status === 'paused' ? E.status.paused : E.status.playing;
    const loopBadge = queue.loop ? ` · ${E.player.loop} Döngü` : '';
    const volBadge  = ` · ${queue.volume >= 100 ? E.controls.volUp : E.controls.volDown} %${queue.volume}`;

    const thumbnail = new ThumbnailBuilder().setURL(
      track.thumbnail || 'https://i.imgur.com/AfFp7pu.png'
    );

    const infoText = new TextDisplayBuilder().setContent(
      `-# ${status} NOW PLAYING${loopBadge}${volBadge}\n` +
      `### [${track.title}](${track.url})\n` +
      `-# ${track.requestedBy} · ${track.duration}\n` +
      `\n` +
      `${bar}  \`${timeNow} / ${track.duration}\``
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

    const container = new ContainerBuilder()
      .addSectionComponents(section)
      .addSeparatorComponents(separator)
      .addActionRowComponents(actionRow);

    return interaction.reply({
      components: [container],
      flags: MessageFlags.IsComponentsV2,
    });
  },
};
