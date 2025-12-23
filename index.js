// Require the necessary discord.js classes
const { Client, Events, GatewayIntentBits } = require('discord.js');
require('dotenv').config();
const { DISCORD_TOKEN, DISCORD_APP_ID } = process.env;
const { loadCommands, registerCommands } = require('./src/commandHandler');

// Create a new client instance
const client = new Client({ intents: [GatewayIntentBits.Guilds] });

// Charger les commandes
client.commands = loadCommands(client);

// When the client is ready, run this code (only once).
client.once(Events.ClientReady, async (readyClient) => {
    console.log(`✅ Bot connecté en tant que ${readyClient.user.tag}`);

    // Enregistrer les commandes slash auprès de Discord
    await registerCommands(client, DISCORD_TOKEN, DISCORD_APP_ID);
});

// Gérer les interactions (commandes slash)
client.on(Events.InteractionCreate, async (interaction) => {
    if (!interaction.isChatInputCommand()) return;

    const command = client.commands.get(interaction.commandName);

    if (!command) {
        console.error(`❌ Commande ${interaction.commandName} introuvable`);
        return;
    }

    try {
        await command.execute(interaction);
    } catch (error) {
        console.error(`❌ Erreur lors de l'exécution de ${interaction.commandName}:`, error);

        const errorMessage = {
            content: '❌ Une erreur est survenue lors de l\'exécution de cette commande.',
            ephemeral: true
        };

        if (interaction.replied || interaction.deferred) {
            await interaction.followUp(errorMessage);
        } else {
            await interaction.reply(errorMessage);
        }
    }
});

// Gérer les interactions de menu de sélection et de boutons
client.on(Events.InteractionCreate, async (interaction) => {
    const sshService = require('./src/services/sshService');
    const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');

    // Vérifier l'autorisation pour toutes les interactions
    const authorizedUsers = process.env.AUTHORIZED_USER_IDS?.split(',') || [];
    if (authorizedUsers.length > 0 && !authorizedUsers.includes(interaction.user.id)) {
        return interaction.reply({
            content: '❌ Vous n\'êtes pas autorisé à utiliser cette fonctionnalité.',
            ephemeral: true
        });
    }

    // Gérer le menu de sélection de container
    if (interaction.isStringSelectMenu() && interaction.customId === 'docker_select') {
        await interaction.deferUpdate();

        try {
            const containerId = interaction.values[0];

            // Établir la connexion SSH si nécessaire
            if (!sshService.isConnectionActive()) {
                await sshService.connect();
            }

            // Récupérer les informations détaillées du container
            const result = await sshService.listContainersDetailed();
            const containerLines = result.stdout.trim().split('\n').filter(line => line);
            const containers = containerLines.map(line => JSON.parse(line));
            const selectedContainer = containers.find(c => c.ID === containerId);

            if (!selectedContainer) {
                return interaction.followUp({
                    content: '❌ Container introuvable.',
                    ephemeral: true
                });
            }

            // Créer l'embed avec les détails du container
            const statusEmoji = selectedContainer.State === 'running' ? '🟢' :
                selectedContainer.State === 'exited' ? '🔴' : '🟡';

            const embed = new EmbedBuilder()
                .setColor(selectedContainer.State === 'running' ? 0x00FF00 : 0xFF0000)
                .setTitle(`${statusEmoji} ${selectedContainer.Names}`)
                .addFields(
                    { name: '🆔 ID', value: `\`${selectedContainer.ID}\``, inline: true },
                    { name: '📦 Image', value: selectedContainer.Image, inline: true },
                    { name: '📊 État', value: selectedContainer.State, inline: true },
                    { name: '⏱️ Status', value: selectedContainer.Status, inline: false }
                )
                .setTimestamp();

            // Créer les boutons d'action
            const buttons = new ActionRowBuilder()
                .addComponents(
                    new ButtonBuilder()
                        .setCustomId(`docker_restart_${containerId}`)
                        .setLabel('Redémarrer')
                        .setEmoji('🔄')
                        .setStyle(ButtonStyle.Primary),
                    new ButtonBuilder()
                        .setCustomId(`docker_stop_${containerId}`)
                        .setLabel('Arrêter')
                        .setEmoji('🛑')
                        .setStyle(ButtonStyle.Danger)
                        .setDisabled(selectedContainer.State !== 'running'),
                    new ButtonBuilder()
                        .setCustomId(`docker_logs_${containerId}`)
                        .setLabel('Logs')
                        .setEmoji('📋')
                        .setStyle(ButtonStyle.Secondary)
                );

            // Garder le menu de sélection
            const selectMenu = interaction.message.components[0];

            await interaction.editReply({
                embeds: [embed],
                components: [selectMenu, buttons]
            });

        } catch (error) {
            console.error('Erreur lors de la sélection du container:', error);
            await interaction.followUp({
                content: `❌ Erreur: ${error.message}`,
                ephemeral: true
            });
        }
    }

    // Gérer les boutons d'action
    if (interaction.isButton() && interaction.customId.startsWith('docker_')) {
        try {
            // Parser le customId correctement pour tous les types de boutons
            const parts = interaction.customId.split('_');
            // Format: docker_action_containerId OU docker_confirm_stop_containerId OU docker_cancel_stop_containerId

            let action, containerId;

            if (parts[1] === 'confirm' || parts[1] === 'cancel') {
                // Format: docker_confirm_stop_containerId ou docker_cancel_stop_containerId
                action = parts[1]; // 'confirm' ou 'cancel'
                containerId = parts.slice(3).join('_'); // Tout après 'stop'
            } else {
                // Format: docker_action_containerId
                action = parts[1]; // 'restart', 'stop', 'logs'
                containerId = parts.slice(2).join('_'); // Tout après l'action
            }

            // Gérer la confirmation pour l'arrêt
            if (action === 'confirm' && interaction.customId.includes('stop')) {
                await interaction.deferReply({ ephemeral: true });

                // Établir la connexion SSH si nécessaire
                if (!sshService.isConnectionActive()) {
                    await sshService.connect();
                }

                const result = await sshService.stopContainer(containerId);

                if (result.code !== 0) {
                    return interaction.editReply({
                        content: `❌ Erreur lors de l'arrêt du container:\n\`\`\`\n${result.stderr}\n\`\`\``
                    });
                }

                return interaction.editReply({
                    content: `✅ Container \`${containerId.substring(0, 12)}\` arrêté avec succès!`
                });
            }

            // Gérer l'annulation de la confirmation
            if (action === 'cancel' && interaction.customId.includes('stop')) {
                return interaction.update({
                    content: '❌ Arrêt du container annulé.',
                    components: []
                });
            }

            // Pour l'action "stop", afficher une confirmation
            if (action === 'stop') {
                const confirmButton = new ButtonBuilder()
                    .setCustomId(`docker_confirm_stop_${containerId}`)
                    .setLabel('Confirmer l\'arrêt')
                    .setEmoji('✅')
                    .setStyle(ButtonStyle.Danger);

                const cancelButton = new ButtonBuilder()
                    .setCustomId(`docker_cancel_stop_${containerId}`)
                    .setLabel('Annuler')
                    .setEmoji('❌')
                    .setStyle(ButtonStyle.Secondary);

                const confirmRow = new ActionRowBuilder().addComponents(confirmButton, cancelButton);

                return interaction.reply({
                    content: `⚠️ **Confirmation requise**\n\nÊtes-vous sûr de vouloir arrêter le container \`${containerId.substring(0, 12)}\` ?\n\nCette action arrêtera le container immédiatement.`,
                    components: [confirmRow],
                    ephemeral: true
                });
            }

            // Pour les autres actions (restart, logs)
            await interaction.deferReply({ ephemeral: true });

            // Établir la connexion SSH si nécessaire
            if (!sshService.isConnectionActive()) {
                await sshService.connect();
            }

            let result;
            let successMessage;

            switch (action) {
                case 'restart':
                    result = await sshService.restartContainer(containerId);
                    successMessage = `✅ Container \`${containerId.substring(0, 12)}\` redémarré avec succès!`;
                    break;

                case 'logs':
                    result = await sshService.getContainerLogs(containerId, 50);
                    if (result.code === 0) {
                        const logs = result.stdout || 'Aucun log disponible';
                        // Limiter la taille des logs pour Discord (2000 caractères max)
                        const truncatedLogs = logs.length > 1800 ? logs.substring(0, 1800) + '\n...\n(logs tronqués)' : logs;
                        return interaction.editReply({
                            content: `📋 **Logs du container** \`${containerId.substring(0, 12)}\`:\n\`\`\`\n${truncatedLogs}\n\`\`\``
                        });
                    }
                    break;

                default:
                    return interaction.editReply({
                        content: '❌ Action inconnue.'
                    });
            }

            if (result.code !== 0) {
                return interaction.editReply({
                    content: `❌ Erreur lors de l'exécution de l'action:\n\`\`\`\n${result.stderr}\n\`\`\``
                });
            }

            await interaction.editReply({
                content: successMessage
            });

        } catch (error) {
            console.error('Erreur lors de l\'exécution du bouton:', error);

            const errorResponse = {
                content: `❌ Erreur: ${error.message}`
            };

            if (interaction.deferred || interaction.replied) {
                await interaction.editReply(errorResponse);
            } else {
                await interaction.reply({ ...errorResponse, ephemeral: true });
            }
        }
    }
});

// Log in to Discord with your client's token
client.login(DISCORD_TOKEN);
