const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, StringSelectMenuBuilder } = require('discord.js');
const sshService = require('../services/sshService');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('docker-status')
        .setDescription('Affiche tous les containers Docker avec leurs statuts et options de gestion'),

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

            // Récupérer la liste des containers en format JSON
            const result = await sshService.listContainersDetailed();

            if (result.code !== 0) {
                return interaction.editReply({
                    content: `❌ Erreur lors de la récupération des containers:\n\`\`\`\n${result.stderr}\n\`\`\``
                });
            }

            // Parser les containers (chaque ligne est un objet JSON)
            const containerLines = result.stdout.trim().split('\n').filter(line => line);

            if (containerLines.length === 0) {
                return interaction.editReply({
                    content: '📦 Aucun container Docker trouvé sur le serveur.'
                });
            }

            const containers = containerLines.map(line => {
                try {
                    return JSON.parse(line);
                } catch (e) {
                    console.error('Erreur de parsing JSON:', e, line);
                    return null;
                }
            }).filter(c => c !== null);

            // Créer l'embed de résumé
            const embed = new EmbedBuilder()
                .setColor(0x0099FF)
                .setTitle('🐳 Statut des Containers Docker')
                .setDescription(`**${containers.length}** container(s) trouvé(s)\n\nSélectionnez un container ci-dessous pour voir les options de gestion.`)
                .setTimestamp();

            // Ajouter les containers à l'embed
            containers.forEach(container => {
                const statusEmoji = container.State === 'running' ? '🟢' :
                    container.State === 'exited' ? '🔴' : '🟡';
                embed.addFields({
                    name: `${statusEmoji} ${container.Names}`,
                    value: `**ID:** \`${container.ID.substring(0, 12)}\`\n**Image:** ${container.Image}\n**Status:** ${container.Status}`,
                    inline: true
                });
            });

            // Créer le menu de sélection
            const selectMenu = new StringSelectMenuBuilder()
                .setCustomId('docker_select')
                .setPlaceholder('Sélectionnez un container')
                .addOptions(
                    containers.map(container => ({
                        label: container.Names.length > 100 ? container.Names.substring(0, 97) + '...' : container.Names,
                        description: `${container.State} - ${container.Image.substring(0, 50)}`,
                        value: container.ID,
                        emoji: container.State === 'running' ? '🟢' :
                            container.State === 'exited' ? '🔴' : '🟡'
                    }))
                );

            const row = new ActionRowBuilder().addComponents(selectMenu);

            return interaction.editReply({
                embeds: [embed],
                components: [row]
            });

        } catch (error) {
            console.error('Erreur lors de l\'exécution de docker-status:', error);
            return interaction.editReply({
                content: `❌ Erreur de connexion SSH ou d'exécution:\n\`\`\`\n${error.message}\n\`\`\``
            });
        }
    },
};
