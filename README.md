# 🤖 Snakezer - Bot Discord Docker via SSH

Bot Discord permettant de gérer des containers Docker sur un serveur distant via SSH.

## 📋 Prérequis

- Node.js (v16 ou supérieur)
- Un bot Discord configuré sur le [Discord Developer Portal](https://discord.com/developers/applications)
- Accès SSH à un serveur distant avec Docker installé
- Une clé SSH privée pour l'authentification

## 🚀 Installation

1. **Cloner le projet et installer les dépendances**
```bash
npm install
```

2. **Configurer les variables d'environnement**

Créez un fichier `.env` à la racine du projet avec les variables suivantes :

```env
# Discord Configuration
DISCORD_TOKEN=votre_token_discord
DISCORD_APP_ID=votre_application_id

# SSH Configuration
SSH_HOST=votre.serveur.com
SSH_USER=votre_utilisateur
SSH_KEY_PATH=/chemin/vers/votre/cle_privee_ssh
SSH_PORT=22

# Security (optionnel)
AUTHORIZED_USER_IDS=123456789012345678,987654321098765432
```

### 📝 Obtenir les informations Discord

1. Allez sur [Discord Developer Portal](https://discord.com/developers/applications)
2. Sélectionnez votre application (ou créez-en une)
3. **DISCORD_TOKEN** : Onglet "Bot" → "Reset Token"
4. **DISCORD_APP_ID** : Onglet "General Information" → "Application ID"

### 🔐 Configuration SSH

- **SSH_HOST** : Adresse IP ou nom de domaine de votre serveur
- **SSH_USER** : Nom d'utilisateur SSH
- **SSH_KEY_PATH** : Chemin absolu vers votre clé privée SSH (ex: `C:\\Users\\VotreNom\\.ssh\\id_rsa` sur Windows)
- **SSH_PORT** : Port SSH (par défaut 22)

### 🛡️ Sécurité

Pour restreindre l'accès aux commandes Docker, ajoutez les IDs Discord des utilisateurs autorisés dans `AUTHORIZED_USER_IDS` (séparés par des virgules).

Pour obtenir votre ID Discord :
1. Activez le mode développeur dans Discord (Paramètres → Avancés → Mode développeur)
2. Clic droit sur votre nom → Copier l'identifiant

## 🎮 Utilisation

### Démarrer le bot

```bash
# Mode normal
npm start

# Mode watch (redémarre automatiquement lors des modifications)
npm run watch
```

### Commandes disponibles

#### `/docker-ps`
Liste tous les containers Docker sur le serveur distant.

**Exemple :**
```
/docker-ps
```

**Réponse :**
```
📦 Liste des containers Docker:
CONTAINER ID   NAMES              STATUS                    IMAGE
abc123def456   mon-app            Up 2 hours                node:18
789ghi012jkl   ma-database        Up 3 days                 postgres:15
```

#### `/docker-restart`
Redémarre un container Docker spécifique.

**Paramètres :**
- `container` : Nom ou ID du container à redémarrer

**Exemple :**
```
/docker-restart container:mon-app
```

**Réponse :**
```
✅ Container `mon-app` redémarré avec succès!
📊 Nouveau statut: Up 2 seconds
```

## 🏗️ Architecture

```
snakezer/
├── src/
│   ├── commands/
│   │   ├── docker-ps.js         # Commande /docker-ps
│   │   └── docker-restart.js    # Commande /docker-restart
│   ├── services/
│   │   └── sshService.js        # Service de connexion SSH
│   └── commandHandler.js        # Gestionnaire de commandes
├── index.js                     # Point d'entrée du bot
├── .env                         # Variables d'environnement
└── package.json
```

## 🔧 Développement

### Ajouter une nouvelle commande

1. Créez un fichier dans `src/commands/` (ex: `ma-commande.js`)
2. Suivez la structure suivante :

```javascript
const { SlashCommandBuilder } = require('discord.js');
const sshService = require('../services/sshService');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('ma-commande')
    .setDescription('Description de ma commande'),
  
  async execute(interaction) {
    // Vérification de sécurité
    const authorizedUsers = process.env.AUTHORIZED_USER_IDS?.split(',') || [];
    if (authorizedUsers.length > 0 && !authorizedUsers.includes(interaction.user.id)) {
      return interaction.reply({
        content: '❌ Vous n\'êtes pas autorisé à utiliser cette commande.',
        ephemeral: true
      });
    }

    await interaction.deferReply();

    try {
      if (!sshService.isConnectionActive()) {
        await sshService.connect();
      }

      // Votre logique ici
      const result = await sshService.executeCommand('votre commande');
      
      return interaction.editReply({
        content: `Résultat: ${result.stdout}`
      });
    } catch (error) {
      return interaction.editReply({
        content: `❌ Erreur: ${error.message}`
      });
    }
  },
};
```

3. Redémarrez le bot - la commande sera automatiquement chargée et enregistrée

### Méthodes disponibles dans sshService

- `connect()` - Établit la connexion SSH
- `disconnect()` - Ferme la connexion SSH
- `executeCommand(command)` - Exécute une commande shell
- `listContainers()` - Liste les containers Docker
- `restartContainer(name)` - Redémarre un container
- `getContainerLogs(name, lines)` - Récupère les logs d'un container
- `getContainerStatus(name)` - Vérifie le statut d'un container
- `isConnectionActive()` - Vérifie si la connexion est active

## 🐛 Dépannage

### Le bot ne se connecte pas
- Vérifiez que `DISCORD_TOKEN` est correct
- Assurez-vous que le bot a été invité sur votre serveur Discord

### Erreur de connexion SSH
- Vérifiez les informations SSH dans le `.env`
- Assurez-vous que la clé SSH est au bon format et accessible
- Testez la connexion SSH manuellement : `ssh -i /chemin/cle user@host`

### Les commandes n'apparaissent pas
- Attendez quelques minutes (Discord peut mettre du temps à synchroniser)
- Vérifiez que `DISCORD_APP_ID` est correct
- Redémarrez le bot

### Erreur "Vous n'êtes pas autorisé"
- Vérifiez que votre ID Discord est dans `AUTHORIZED_USER_IDS`
- Si `AUTHORIZED_USER_IDS` est vide, tout le monde peut utiliser les commandes

## 📝 Licence

ISC

## 👤 Auteur

hocem
