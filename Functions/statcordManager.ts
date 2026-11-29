import { Client } from 'discord.js';
import * as Statcord from 'statcord.js';
import * as os from 'os';

export class StatcordManager {
    private client: Client;
    private statcord: any;

    constructor(client: Client) {
        this.client = client;
        this.statcord = null;
    }

    private async initializeStatcord(): Promise<void> {
        const apiKey = process.env['STATCORD_API_KEY'];

        if (!apiKey) {

            throw new Error('STATCORD_API_KEY is required');
        }

        if (!this.client.user) {

            return;
        }





        try {
            this.statcord = new (Statcord as any).Client(apiKey, this.client);
        } catch (error) {

            this.statcord = new (Statcord as any).Client({
                key: apiKey,
                client: this.client,
            });
        }
    }

    async start(): Promise<void> {
        try {

            await new Promise((resolve) => setTimeout(resolve, 2000));

            await this.initializeStatcord();




            await this.postStats();


            setInterval(
                async () => {
                    await this.postStats();
                },
                30 * 60 * 1000
            );


        } catch (error) {


        }
    }

    async postStats(): Promise<void> {
        try {
            if (!this.client.user || !this.client.guilds.cache.size) {

                return;
            }

            const stats = {
                servers: this.client.guilds.cache.size,
                users: this.client.users.cache.size,
                members: this.client.guilds.cache.reduce(
                    (acc, guild) => acc + guild.memberCount,
                    0
                ),
                channels: this.client.guilds.cache.reduce(
                    (acc, guild) => acc + guild.channels.cache.size,
                    0
                ),
                shards: this.client.ws?.shards?.size || 0,
                voice: 0,
                playing: this.client.user.presence?.activities?.[0]?.name || 'Guardian Bot',
                uptime: process.uptime(),
                memory: {
                    total: os.totalmem(),
                    used: os.totalmem() - os.freemem(),
                    percentage: Math.round(((os.totalmem() - os.freemem()) / os.totalmem()) * 100),
                },
            };




            try {
                await this.statcord.postStats(stats);
            } catch (error) {

                await this.statcord.post(stats);
            }


        } catch (error) {


        }
    }

    async stop(): Promise<void> {
        try {
            await this.statcord.postStats({
                servers: 0,
                users: 0,
                members: 0,
                channels: 0,
                shards: 0,
                voice: 0,
                playing: 'Offline',
                uptime: 0,
                memory: { total: 0, used: 0, percentage: 0 },
            });

        } catch (error) {

        }
    }
}
