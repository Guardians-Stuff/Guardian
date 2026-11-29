import Discord from 'discord.js';
import { removeMember } from '../../Functions/memberTracking.ts';

export default {
    name: 'guildMemberRemove',

    async execute(
        member: Discord.GuildMember | Discord.PartialGuildMember,
        client: Discord.Client
    ) {
        await removeMember(member);
    },
};
