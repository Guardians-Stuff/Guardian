import { Client, EmbedBuilder } from 'discord.js';

export const PREMIUM_RECEIPT_CHANNEL_ID = '1575665787908395018';

interface PremiumReceiptDetails {
    kind: 'purchase' | 'renewal';
    buyerId: string;
    guildId: string | null;
    entitlementId?: string;
    subscriptionId?: string;
    periodEndsAt?: Date;
}

export async function sendPremiumReceipt(
    client: Client,
    details: PremiumReceiptDetails
): Promise<void> {
    const channel = await client.channels.fetch(PREMIUM_RECEIPT_CHANNEL_ID);
    if (!channel || !channel.isTextBased() || !('send' in channel)) {
        throw new Error(
            `Premium receipt channel ${PREMIUM_RECEIPT_CHANNEL_ID} is unavailable or not sendable.`
        );
    }

    const embed = new EmbedBuilder()
        .setColor(0x57f287)
        .setTitle(`Guardian Premium ${details.kind === 'purchase' ? 'Purchase' : 'Renewal'}`)
        .setDescription('A Guardian Premium guild subscription payment was processed.')
        .addFields(
            { name: 'Buyer ID', value: `\`${details.buyerId}\``, inline: true },
            {
                name: 'Guild ID',
                value: details.guildId ? `\`${details.guildId}\`` : 'Unavailable',
                inline: true,
            }
        )
        .setTimestamp();

    if (details.entitlementId) {
        embed.addFields({
            name: 'Entitlement ID',
            value: `\`${details.entitlementId}\``,
            inline: true,
        });
    }

    if (details.subscriptionId) {
        embed.addFields({
            name: 'Subscription ID',
            value: `\`${details.subscriptionId}\``,
            inline: true,
        });
    }

    if (details.periodEndsAt) {
        embed.addFields({
            name: 'Billing period ends',
            value: `<t:${Math.floor(details.periodEndsAt.getTime() / 1000)}:f>`,
            inline: true,
        });
    }

    await channel.send({ embeds: [embed] });
}
