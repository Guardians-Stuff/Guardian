import Discord from 'discord.js';
import { handleRaidButtonInteraction } from '../../Functions/crossServerRaidAlert.ts';

export default {
    name: 'interactionCreate',

    async execute(interaction: Discord.Interaction, client: Discord.Client) {
        if (!interaction.isButton()) return;


        if (!interaction.customId.startsWith('raid_')) return;

        await handleRaidButtonInteraction(interaction as Discord.ButtonInteraction, client);
    },
};
