const fs = require('fs');
const path = require('path');

module.exports = (client) => {
  const eventsPath = path.join(__dirname, '../events');
  const categories = fs.readdirSync(eventsPath);

  for (const category of categories) {
    const categoryPath = path.join(eventsPath, category);
    const eventFiles = fs.readdirSync(categoryPath).filter(file => file.endsWith('.js'));

    for (const file of eventFiles) {
      const event = require(path.join(categoryPath, file));
      if (event.once) {
        client.once(event.name, (...args) => event.execute(...args, client));
      } else {
        client.on(event.name, (...args) => event.execute(...args, client));
      }
    }
  }
};