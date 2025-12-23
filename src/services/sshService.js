const { Client } = require('ssh2');
const fs = require('fs');
const path = require('path');

/**
 * Service SSH pour gérer la connexion et l'exécution de commandes Docker sur un serveur distant
 */
class SSHService {
    constructor() {
        this.client = null;
        this.isConnected = false;
        this.config = {
            host: process.env.SSH_HOST,
            port: process.env.SSH_PORT || 22,
            username: process.env.SSH_USER,
            privateKey: null
        };

        // Charger la clé privée SSH si le chemin est défini
        if (process.env.SSH_KEY_PATH) {
            try {
                const keyPath = path.resolve(process.env.SSH_KEY_PATH);
                this.config.privateKey = fs.readFileSync(keyPath);
            } catch (error) {
                console.error('❌ Erreur lors du chargement de la clé SSH:', error.message);
            }
        }
    }

    /**
     * Établit une connexion SSH au serveur distant
     * @returns {Promise<boolean>} True si la connexion est établie
     */
    connect() {
        return new Promise((resolve, reject) => {
            if (this.isConnected) {
                resolve(true);
                return;
            }

            this.client = new Client();

            this.client.on('ready', () => {
                console.log('✅ Connexion SSH établie');
                this.isConnected = true;
                resolve(true);
            });

            this.client.on('error', (err) => {
                console.error('❌ Erreur de connexion SSH:', err.message);
                this.isConnected = false;
                reject(err);
            });

            this.client.on('close', () => {
                console.log('🔌 Connexion SSH fermée');
                this.isConnected = false;
            });

            try {
                this.client.connect(this.config);
            } catch (error) {
                reject(error);
            }
        });
    }

    /**
     * Exécute une commande sur le serveur distant via SSH
     * @param {string} command - La commande à exécuter
     * @returns {Promise<{stdout: string, stderr: string, code: number}>}
     */
    executeCommand(command) {
        return new Promise((resolve, reject) => {
            if (!this.isConnected) {
                reject(new Error('Connexion SSH non établie. Appelez connect() d\'abord.'));
                return;
            }

            this.client.exec(command, (err, stream) => {
                if (err) {
                    reject(err);
                    return;
                }

                let stdout = '';
                let stderr = '';

                stream.on('close', (code, signal) => {
                    resolve({
                        stdout: stdout.trim(),
                        stderr: stderr.trim(),
                        code: code || 0
                    });
                });

                stream.on('data', (data) => {
                    stdout += data.toString();
                });

                stream.stderr.on('data', (data) => {
                    stderr += data.toString();
                });
            });
        });
    }

    /**
     * Liste tous les containers Docker (équivalent de docker ps -a)
     * @returns {Promise<{stdout: string, stderr: string, code: number}>}
     */
    async listContainers() {
        return this.executeCommand('docker ps -a --format "table {{.ID}}\\t{{.Names}}\\t{{.Status}}\\t{{.Image}}"');
    }

    /**
     * Liste tous les containers Docker avec des données structurées (format JSON)
     * @returns {Promise<{stdout: string, stderr: string, code: number}>}
     */
    async listContainersDetailed() {
        return this.executeCommand('docker ps -a --format "{{json .}}"');
    }

    /**
     * Redémarre un container Docker spécifique
     * @param {string} containerName - Nom ou ID du container
     * @returns {Promise<{stdout: string, stderr: string, code: number}>}
     */
    async restartContainer(containerName) {
        return this.executeCommand(`docker restart ${containerName}`);
    }

    /**
     * Arrête un container Docker spécifique
     * @param {string} containerName - Nom ou ID du container
     * @returns {Promise<{stdout: string, stderr: string, code: number}>}
     */
    async stopContainer(containerName) {
        return this.executeCommand(`docker stop ${containerName}`);
    }

    /**
     * Obtient les logs d'un container Docker
     * @param {string} containerName - Nom ou ID du container
     * @param {number} lines - Nombre de lignes à récupérer (par défaut: 50)
     * @returns {Promise<{stdout: string, stderr: string, code: number}>}
     */
    async getContainerLogs(containerName, lines = 50) {
        return this.executeCommand(`docker logs --tail ${lines} ${containerName}`);
    }

    /**
     * Vérifie le statut d'un container Docker spécifique
     * @param {string} containerName - Nom ou ID du container
     * @returns {Promise<{stdout: string, stderr: string, code: number}>}
     */
    async getContainerStatus(containerName) {
        return this.executeCommand(`docker ps -a --filter "name=${containerName}" --format "{{.Status}}"`);
    }

    /**
     * Ferme la connexion SSH
     */
    disconnect() {
        if (this.client) {
            this.client.end();
            this.isConnected = false;
            console.log('🔌 Déconnexion SSH effectuée');
        }
    }

    /**
     * Vérifie si la connexion SSH est active
     * @returns {boolean}
     */
    isConnectionActive() {
        return this.isConnected;
    }
}

// Export une instance singleton du service SSH
module.exports = new SSHService();
