const { SlashCommandBuilder, MessageFlags } = require('discord.js');
const { getQueue } = require('../../utils/playerManager');
const E = require('../../emojis.json');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('volume')
    .setDescription('Ses seviyesini ayarlar veya gösterir. (0-200)')
    .addIntegerOption(option =>
      option.setName('seviye')
        .setDescription('Ses seviyesi (0-200, varsayılan: 100)')
        .setMinValue(0)
        .setMaxValue(200)
    ),

  async execute(interaction, client) {
    const queue = getQueue(client, interaction.guildId);

    const seviye = interaction.options.getInteger('seviye');

    // Sadece göster
    if (seviye === null) {
      return interaction.reply({
        content: `${E.controls.volUp} Mevcut ses seviyesi: **%${queue.volume}**`,
        flags: MessageFlags.Ephemeral,
      });
    }

    queue.volume = seviye;

    // Çalan şarkı varsa — yeni ses seviyesi bir sonraki şarkıda geçerli olur
    // (ffmpeg stream'i yeniden başlatmak gerekir, mevcut resource'u değiştiremeyiz)
    const note = queue.isPlaying ? '\n-# Yeni ses seviyesi bir sonraki şarkıda uygulanır.' : '';

    const icon = seviye === 0
      ? '🔇'
      : seviye < 50
        ? E.controls.volDown
        : E.controls.volUp;

    return interaction.reply({
      content: `${icon} Ses seviyesi **%${seviye}** olarak ayarlandı.${note}`,
      flags: MessageFlags.Ephemeral,
    });
  },
};
