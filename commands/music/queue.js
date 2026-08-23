const {
  SlashCommandBuilder,
  ContainerBuilder,
  TextDisplayBuilder,
  SeparatorBuilder,
  SeparatorSpacingSize,
  MessageFlags,
} = require('discord.js');
const { getQueue } = require('../../utils/playerManager');
const E = require('../../emojis.json');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('queue')
    .setDescription('Müzik kuyruğunu gösterir.'),

  async execute(interaction, client) {
    const queue = getQueue(client, interaction.guildId);

    if (!queue.tracks.length) {
      return interaction.reply({
        content: `${E.status.stopped} Kuyruk boş.`,
        flags: MessageFlags.Ephemeral,
      });
    }

    const maxShow = 10;
    const tracks  = queue.tracks.slice(0, maxShow);
    const rest    = queue.tracks.length - maxShow;

    const lines = tracks.map((t, i) => {
      const prefix = i === 0 ? `${E.status.playing} **Şu an çalıyor**` : `\`${i}.\``;
      return `${prefix} [${t.title}](${t.url}) · \`${t.duration}\` · ${t.requestedBy}`;
    });

    if (rest > 0) lines.push(`-# ... ve ${rest} şarkı daha`);

    const loopStatus = queue.loop ? ` · ${E.player.loop} Döngü açık` : '';
    const header = new TextDisplayBuilder().setContent(
      `### ${E.music.queue} Kuyruk — ${queue.tracks.length} şarkı${loopStatus}\n` +
      lines.join('\n')
    );

    const container = new ContainerBuilder()
      .addTextDisplayComponents(header);

    return interaction.reply({
      components: [container],
      flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2,
    });
  },
};
