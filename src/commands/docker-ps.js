const { SlashCommandBuilder } = require('discord.js');
const sshService = require('../services/sshService');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('docker-ps')
        .setDescription('Liste tous les containers Docker sur le serveur distant'),

    async execute(interaction) {
        // Vérifier si l'utilisateur est autorisé
        const authorizedUsers = process.env.AUTHORIZED_USER_IDS?.split(',') || [];
        if (authorizedUsers.length > 0 && !authorizedUsers.includes(interaction.user.id)) {
            return interaction.reply({
                content: '❌ Vous n\'êtes pas autorisé à utiliser cette commande.',
                ephemeral: true
            });
        }

        // Différer la réponse car la connexion SSH peut prendre du temps
        await interaction.deferReply();

        try {
            // Établir la connexion SSH si nécessaire
            if (!sshService.isConnectionActive()) {
                await sshService.connect();
            }

            // Récupérer la liste des containers
            const result = await sshService.listContainers();

            if (result.code !== 0) {
                return interaction.editReply({
                    content: `❌ Erreur lors de la récupération des containers:\n\`\`\`\n${result.stderr}\n\`\`\``
                });
            }

            // Formater la réponse
            const containerList = result.stdout || 'Aucun container trouvé';

            // Discord a une limite de 2000 caractères par message
            if (containerList.length > 1900) {
                return interaction.editReply({
                    content: '📦 **Liste des containers Docker:**\n```\n' + containerList.substring(0, 1900) + '\n...\n```\n⚠️ Liste tronquée (trop de containers)'
                });
            }

            return interaction.editReply({
                content: `📦 **Liste des containers Docker:**\n\`\`\`\n${containerList}\n\`\`\``
            });

        } catch (error) {
            console.error('Erreur lors de l\'exécution de docker-ps:', error);
            return interaction.editReply({
                content: `❌ Erreur de connexion SSH ou d'exécution:\n\`\`\`\n${error.message}\n\`\`\``
            });
        }
    },
};
