const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { getQueue } = require('../../utils/playerManager');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('skip')
    .setDescription('Çalan şarkıyı geçer.'),

  async execute(interaction, client) {
    const queue = getQueue(client, interaction.guildId);

    if (!queue || !queue.isPlaying || queue.tracks.length === 0) {
      return interaction.reply({ content: '❌ Şu anda çalan bir şarkı yok!', ephemeral: true });
    }

    const currentTitle = queue.tracks[0].title;
    queue.player.stop();

    const embed = new EmbedBuilder()
      .setColor('#5865F2')
      .setDescription(`⏭️ **${currentTitle}** şarkısı geçildi!`);

    return interaction.reply({ embeds: [embed] });
  }
};