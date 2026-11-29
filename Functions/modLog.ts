import Discord from 'discord.js';
import { GuildsManager } from '../Classes/GuildsManager.ts';


export async function sendModLog(
    guild: Discord.Guild,
    dbGuild: GuildsManager,
    embed: Discord.EmbedBuilder,
    files: Discord.AttachmentBuilder[] = []
): Promise<void> {
    if (!dbGuild?.logs?.enabled || !dbGuild.logs.moderator) return;

    const channel = await guild.channels.fetch(dbGuild.logs.moderator).catch(() => null);
    if (channel && channel instanceof Discord.TextChannel) {
        const payload: Discord.MessageCreateOptions = { embeds: [embed] };
        if (files.length > 0) payload.files = files;
        await channel.send(payload).catch((err) => console.error('Error sending mod log:', err));
    }
}
