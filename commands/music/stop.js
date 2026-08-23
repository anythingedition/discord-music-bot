const { SlashCommandBuilder, MessageFlags } = require('discord.js');
const { getQueue } = require('../../utils/playerManager');
const E = require('../../emojis.json');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('stop')
    .setDescription('Müziği durdurur ve ses kanalından ayrılır.'),

  async execute(interaction, client) {
    const queue = getQueue(client, interaction.guildId);

    if (!queue?.isPlaying && !queue?.connection) {
      return interaction.reply({
        content: `${E.status.stopped} Zaten çalan bir şey yok.`,
        flags: MessageFlags.Ephemeral,
      });
    }

    queue.tracks.length = 0;
    queue.loop = false;
    queue.mode247 = false;
    queue.voiceChannel247 = null;
    queue.player.stop(true);

    if (queue.connection) {
      queue.connection.destroy();
      queue.connection = null;
    }

    queue.isPlaying = false;

    return interaction.reply({
      content: `${E.player.stop} Müzik durduruldu ve ses kanalından ayrıldım.`,
    });
  },
};
