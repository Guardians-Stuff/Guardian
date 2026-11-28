import { Client, Entitlement, EntitlementType } from 'discord.js';
import { PREMIUM_SKU_ID } from '../../Functions/premium.ts';
import { sendPremiumReceipt } from '../../Functions/premiumReceipt.ts';

export default {
    name: 'entitlementCreate',
    async execute(entitlement: Entitlement, client: Client) {
        if (
            entitlement.skuId !== PREMIUM_SKU_ID ||
            entitlement.type !== EntitlementType.ApplicationSubscription ||
            entitlement.isTest()
        ) {
            return;
        }

        try {
            await sendPremiumReceipt(client, {
                kind: 'purchase',
                buyerId: entitlement.userId || 'Unavailable',
                guildId: entitlement.guildId,
                entitlementId: entitlement.id,
            });
        } catch (error) {
            console.error('Failed to send Guardian Premium purchase notification:', error);
        }
    },
};
