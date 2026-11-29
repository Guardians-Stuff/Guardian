import Discord from 'discord.js';
import { GuildsManager } from '../Classes/GuildsManager.ts';

export const SUGGESTION_EMOJIS = ['✅', '❌'];


export async function getSuggestionReactionCounts(
    message: Discord.Message
): Promise<{ yes: number; no: number }> {
    const msg = message.partial ? await message.fetch() : message;
    let yes = 0;
    let no = 0;
    for (const emoji of SUGGESTION_EMOJIS) {
        const reaction = msg.reactions.cache.get(emoji);
        if (!reaction) continue;
        try {
            const users = await reaction.users.fetch();
            const count = users.filter((u) => !u.bot).size;
            if (emoji === '✅') yes = count;
            else if (emoji === '❌') no = count;
        } catch {

        }
    }
    return { yes, no };
}


export async function getSuggestionPercentageString(message: Discord.Message): Promise<string> {
    const { yes, no } = await getSuggestionReactionCounts(message);
    const total = yes + no;
    if (total === 0) return '✅ 0% | ❌ 0%';
    const yesPct = Math.round((yes / total) * 100);
    const noPct = 100 - yesPct;
    return `✅ ${yesPct}% | ❌ ${noPct}%`;
}


export function isSuggestionMessage(message: Discord.Message, dbGuild: GuildsManager): boolean {
    if (!message.guild || !dbGuild?.suggestion?.enabled || !dbGuild.suggestion.reactions)
        return false;
    if (message.channel.id !== dbGuild.suggestion.channel) return false;
    if (message.author?.id !== message.client?.user?.id) return false;
    if (!message.embeds?.[0]) return false;
    return true;
}
