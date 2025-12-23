const { SlashCommandBuilder } = require('discord.js');
const sshService = require('../services/sshService');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('docker-restart')
        .setDescription('Redémarre un container Docker sur le serveur distant')
        .addStringOption(option =>
            option
                .setName('container')
                .setDescription('Nom ou ID du container à redémarrer')
                .setRequired(true)
        ),

    async execute(interaction) {
        // Vérifier si l'utilisateur est autorisé
        const authorizedUsers = process.env.AUTHORIZED_USER_IDS?.split(',') || [];
        if (authorizedUsers.length > 0 && !authorizedUsers.includes(interaction.user.id)) {
            return interaction.reply({
                content: '❌ Vous n\'êtes pas autorisé à utiliser cette commande.',
                ephemeral: true
            });
        }

        const containerName = interaction.options.getString('container');

        // Différer la réponse car la connexion SSH peut prendre du temps
        await interaction.deferReply();

        try {
            // Établir la connexion SSH si nécessaire
            if (!sshService.isConnectionActive()) {
                await sshService.connect();
            }

            // Vérifier d'abord si le container existe
            const statusResult = await sshService.getContainerStatus(containerName);

            if (!statusResult.stdout) {
                return interaction.editReply({
                    content: `❌ Container \`${containerName}\` introuvable sur le serveur.`
                });
            }

            // Redémarrer le container
            const result = await sshService.restartContainer(containerName);

            if (result.code !== 0) {
                return interaction.editReply({
                    content: `❌ Erreur lors du redémarrage du container \`${containerName}\`:\n\`\`\`\n${result.stderr}\n\`\`\``
                });
            }

            // Vérifier le nouveau statut après redémarrage
            const newStatusResult = await sshService.getContainerStatus(containerName);
            const newStatus = newStatusResult.stdout || 'Statut inconnu';

            return interaction.editReply({
                content: `✅ Container \`${containerName}\` redémarré avec succès!\n📊 **Nouveau statut:** ${newStatus}`
            });

        } catch (error) {
            console.error('Erreur lors de l\'exécution de docker-restart:', error);
            return interaction.editReply({
                content: `❌ Erreur de connexion SSH ou d'exécution:\n\`\`\`\n${error.message}\n\`\`\``
            });
        }
    },
};
