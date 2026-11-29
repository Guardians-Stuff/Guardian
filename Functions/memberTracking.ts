import Discord from 'discord.js';
import { GuildsManager } from '../Classes/GuildsManager.ts';


export async function fetchAllMembers(client: Discord.Client): Promise<void> {
    const guilds = await client.guilds.fetch().catch(() => null);
    if (!guilds) {

        await new Promise((resolve) => setTimeout(resolve, 1000));
        return await fetchAllMembers(client);
    }

    const fetchedGuilds: Discord.Guild[] = [];
    for (const guild of guilds.values()) {
        const fetchedGuild = await guild.fetch().catch((e) => {
            console.log(e.stack);
            return null;
        });
        if (fetchedGuild) fetchedGuilds.push(fetchedGuild);
    }

    for (const guild of fetchedGuilds) await addGuild(guild);
}


export async function addGuild(guild: Discord.Guild, retries = 0): Promise<void> {

    if (!guild.members || typeof guild.members.fetch !== 'function') {
        return;
    }

    const members = await guild.members.fetch().catch((e) => {
        return null;
    });

    if (!members) {
        if (retries >= 5) {
            return;
        }
        return await addGuild(guild, retries + 1);
    }

    const dbGuild = await GuildsManager.fetch(guild.id);
    dbGuild.members = [...members.keys()];
}


export async function removeGuild(guild: Discord.Guild): Promise<void> {
    const dbGuild = await GuildsManager.fetch(guild.id);

    dbGuild.members = [];
}


export async function addMember(
    member: Discord.GuildMember | Discord.PartialGuildMember
): Promise<void> {
    const dbGuild = await GuildsManager.fetch(member.guild.id);
    if (!dbGuild.members.includes(member.id)) {
        const members = dbGuild.members;
        members.push(member.id);
        dbGuild.members = members;
    }
}


export async function removeMember(
    member: Discord.GuildMember | Discord.PartialGuildMember
): Promise<void> {
    const dbGuild = await GuildsManager.fetch(member.guild.id);
    dbGuild.members = dbGuild.members.filter((id) => id !== member.id);
}
