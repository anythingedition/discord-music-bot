const { SlashCommandBuilder, MessageFlags } = require('discord.js');
const { getQueue } = require('../../utils/playerManager');
const E = require('../../emojis.json');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('pause')
    .setDescription('Çalan şarkıyı duraklatır veya devam ettirir.'),

  async execute(interaction, client) {
    const queue = getQueue(client, interaction.guildId);

    if (!queue?.isPlaying) {
      return interaction.reply({
        content: `${E.status.stopped} Çalan şarkı yok.`,
        flags: MessageFlags.Ephemeral,
      });
    }

    const isPaused = queue.player.state.status === 'paused';

    if (isPaused) {
      queue.player.unpause();
      return interaction.reply({
        content: `${E.status.playing} Şarkı devam ettirildi.`,
        flags: MessageFlags.Ephemeral,
      });
    } else {
      queue.player.pause();
      return interaction.reply({
        content: `${E.status.paused} Şarkı duraklatıldı.`,
        flags: MessageFlags.Ephemeral,
      });
    }
  },
};
