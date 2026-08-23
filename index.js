const { Client, GatewayIntentBits } = require('discord.js');
const config = require('./config.json');

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildVoiceStates,
    GatewayIntentBits.GuildMessages,
  ]
});

['commandHandler', 'eventHandler'].forEach(handler => {
  require(`./handlers/${handler}`)(client);
});

client.login(config.token);
