# Plan d'implémentation : Bot Discord Docker via SSH

## Objectif
Permettre au bot Discord de gérer des containers Docker sur un serveur distant via SSH.

## Configuration actuelle
- [x] Base Discord.js fonctionnelle
- [x] Fichier .env configuré (Token, AppID, etc.)

## Tâches à accomplir
- [x] Ajouter SSH_HOST, SSH_USER, SSH_KEY_PATH dans le .env
- [x] Installer la dépendance `ssh2`
- [x] Créer `src/services/sshService.js` (Gestion de la connexion et exécution de commandes)
- [x] Créer la commande Slash `/docker-ps` (Liste les containers distants)
- [x] Créer la commande Slash `/docker-restart` (Redémarre un container distant)
- [x] Sécuriser les commandes (Restriction par ID utilisateur Discord)
- [x] Ajoute une commande qui permet d'afficher chaque docker avec un status et trois boutons: redemarrer, arreter et logs
- [x] Fais l'implementation des boutons
