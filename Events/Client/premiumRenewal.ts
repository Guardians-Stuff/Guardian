import { Client, Subscription } from 'discord.js';
import { PREMIUM_SKU_ID } from '../../Functions/premium.ts';
import { sendPremiumReceipt } from '../../Functions/premiumReceipt.ts';

async function getGuildId(subscription: Subscription, client: Client): Promise<string | null> {
    const application = client.application;
    if (!application) {
        console.error('Cannot resolve a Premium renewal guild before the application is ready.');
        return null;
    }

    for (const entitlementId of subscription.entitlementIds) {
        try {
            const entitlement = await application.entitlements.fetch(entitlementId);
            if (entitlement.skuId === PREMIUM_SKU_ID) return entitlement.guildId;
        } catch (error) {
            console.error(`Failed to fetch Premium entitlement ${entitlementId}:`, error);
        }
    }

    return null;
}

export default {
    name: 'subscriptionUpdate',
    async execute(
        oldSubscription: Subscription | null,
        newSubscription: Subscription,
        client: Client
    ) {
        if (
            !oldSubscription ||
            !newSubscription.skuIds.includes(PREMIUM_SKU_ID) ||
            newSubscription.currentPeriodEndTimestamp <= oldSubscription.currentPeriodEndTimestamp
        ) {
            return;
        }

        try {
            const guildId = await getGuildId(newSubscription, client);
            await sendPremiumReceipt(client, {
                kind: 'renewal',
                buyerId: newSubscription.userId,
                guildId,
                subscriptionId: newSubscription.id,
                periodEndsAt: newSubscription.currentPeriodEndAt,
            });
        } catch (error) {
            console.error('Failed to send Guardian Premium renewal notification:', error);
        }
    },
};
