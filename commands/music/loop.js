const { SlashCommandBuilder, MessageFlags } = require('discord.js');
const { getQueue } = require('../../utils/playerManager');
const E = require('../../emojis.json');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('loop')
    .setDescription('Döngü modunu açar veya kapatır.'),

  async execute(interaction, client) {
    const queue = getQueue(client, interaction.guildId);
    queue.loop = !queue.loop;

    return interaction.reply({
      content: queue.loop
        ? `${E.player.loop} Döngü **açıldı** — mevcut şarkı tekrarlanacak.`
        : `${E.player.loop} Döngü **kapatıldı**.`,
      flags: MessageFlags.Ephemeral,
    });
  },
};
