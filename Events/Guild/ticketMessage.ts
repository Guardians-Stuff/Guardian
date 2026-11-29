import Discord from 'discord.js';
import { GuildsManager } from '../../Classes/GuildsManager.ts';
import Tickets from '../../Schemas/Tickets.ts';

export default {
    name: 'messageCreate',

    async execute(message: Discord.Message) {
        if (
            !message.guild ||
            message.channel.type !== Discord.ChannelType.GuildText ||
            message.author.bot
        )
            return;

        const guild = await GuildsManager.fetch(message.guild.id);
        if (!guild.tickets.enabled || message.channel.parent?.id !== guild.tickets.category) return;

        const ticket = await Tickets.findOne({
            guild: message.guild.id,
            channel: message.channel.id,
            active: true,
        });
        if (!ticket) return;

        await Tickets.updateOne(
            { guild: message.guild.id, channel: message.channel.id, active: true },
            {
                $push: {
                    messages: {
                        user: message.author.id,
                        message: message.content,
                        images: message.attachments.map((attachment) => attachment.url),
                        time: Date.now(),
                    },
                },
            }
        );
    },
};
