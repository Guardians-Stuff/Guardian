import Discord from 'discord.js';


export async function setLockdown(guild: Discord.Guild, active: boolean): Promise<void> {
    if (!guild || !guild.roles || !guild.channels) return;

    const everyoneRole = guild.roles.everyone;
    if (!everyoneRole) return;

    const textLikeChannels = guild.channels.cache.filter(
        (ch) =>
            ch &&
            (ch.type === Discord.ChannelType.GuildText ||
                ch.type === Discord.ChannelType.GuildAnnouncement)
    ) as Discord.Collection<string, Discord.TextChannel | Discord.NewsChannel>;

    for (const channel of textLikeChannels.values()) {
        await channel.permissionOverwrites
            .edit(everyoneRole, { SendMessages: active ? false : null })
            .catch(() => null);
    }
}
