const { REST, Routes } = require('discord.js');
const config = require('../../config.json');

module.exports = {
  name: 'ready',
  once: true,
  async execute(client) {
    console.log(`[Music] Bot ${client.user.tag} olarak aktif!`);

    const rest = new REST({ version: '10' }).setToken(config.token);
    const commandsData = Array.from(client.commands.values()).map(cmd => cmd.data.toJSON());

    try {
      console.log('[Music] Slash komutları kaydediliyor...');
      await rest.put(
        Routes.applicationCommands(config.clientId),
        { body: commandsData }
      );
      console.log('[Music] Slash komutları başarıyla aktif edildi!');
    } catch (error) {
      console.error(error);
    }
  }
};