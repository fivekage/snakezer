const fs = require('fs');
const path = require('path');

/**
 * Charge dynamiquement toutes les commandes depuis le dossier commands
 * @param {Client} client - Instance du client Discord
 * @returns {Collection} Collection des commandes chargées
 */
function loadCommands(client) {
    const { Collection } = require('discord.js');
    const commands = new Collection();
    const commandsPath = path.join(__dirname, 'commands');

    // Vérifier si le dossier commands existe
    if (!fs.existsSync(commandsPath)) {
        console.warn('⚠️ Le dossier commands n\'existe pas encore');
        return commands;
    }

    const commandFiles = fs.readdirSync(commandsPath).filter(file => file.endsWith('.js'));

    for (const file of commandFiles) {
        const filePath = path.join(commandsPath, file);
        const command = require(filePath);

        // Vérifier que la commande a les propriétés requises
        if ('data' in command && 'execute' in command) {
            commands.set(command.data.name, command);
            console.log(`✅ Commande chargée: ${command.data.name}`);
        } else {
            console.warn(`⚠️ La commande ${file} est mal formatée (manque data ou execute)`);
        }
    }

    return commands;
}

/**
 * Enregistre les commandes slash auprès de Discord
 * @param {Client} client - Instance du client Discord
 * @param {string} token - Token du bot Discord
 * @param {string} clientId - ID de l'application Discord
 */
async function registerCommands(client, token, clientId) {
    const { REST, Routes } = require('discord.js');
    const commands = [];

    // Charger toutes les commandes
    const commandsPath = path.join(__dirname, 'commands');
    if (!fs.existsSync(commandsPath)) {
        console.warn('⚠️ Aucune commande à enregistrer');
        return;
    }

    const commandFiles = fs.readdirSync(commandsPath).filter(file => file.endsWith('.js'));

    for (const file of commandFiles) {
        const command = require(path.join(commandsPath, file));
        if ('data' in command) {
            commands.push(command.data.toJSON());
        }
    }

    // Construire et préparer une instance du module REST
    const rest = new REST().setToken(token);

    try {
        console.log(`🔄 Enregistrement de ${commands.length} commande(s) slash...`);

        // Enregistrer les commandes globalement
        const data = await rest.put(
            Routes.applicationCommands(clientId),
            { body: commands },
        );

        console.log(`✅ ${data.length} commande(s) slash enregistrée(s) avec succès!`);
    } catch (error) {
        console.error('❌ Erreur lors de l\'enregistrement des commandes:', error);
    }
}

module.exports = {
    loadCommands,
    registerCommands
};
