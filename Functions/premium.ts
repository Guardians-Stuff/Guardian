import { ActionRowBuilder, BaseInteraction, ButtonBuilder, ButtonStyle, Guild } from 'discord.js';

const premiumSkuId = process.env['PREMIUM_SKU_ID'];
if (!premiumSkuId) {
    throw new Error('PREMIUM_SKU_ID must be set in the environment.');
}

export const PREMIUM_SKU_ID = premiumSkuId;

const entitlementCache = new Map<string, { hasPremium: boolean; expiresAt: number }>();
const entitlementRequests = new Map<string, Promise<boolean>>();
const ENTITLEMENT_CACHE_TTL = 15_000;

export function hasPremiumGuildEntitlement(interaction: BaseInteraction): boolean {
    if (!interaction.guildId) return false;

    return interaction.entitlements.some(
        (entitlement) =>
            entitlement.skuId === PREMIUM_SKU_ID &&
            entitlement.guildId === interaction.guildId &&
            entitlement.isActive()
    );
}

export async function fetchGuildPremiumEntitlement(guild: Guild): Promise<boolean> {
    const now = Date.now();
    const cached = entitlementCache.get(guild.id);
    if (cached && cached.expiresAt > now) return cached.hasPremium;

    const existingRequest = entitlementRequests.get(guild.id);
    if (existingRequest) return existingRequest;

    const request = (async () => {
        const application = guild.client.application;
        if (!application) {
            throw new Error('Cannot check Guardian Premium before the application is ready.');
        }

        const entitlements = await application.entitlements.fetch({
            guild: guild.id,
            skus: [PREMIUM_SKU_ID],
            excludeEnded: true,
            excludeDeleted: true,
        });
        const hasPremium = entitlements.some(
            (entitlement) =>
                entitlement.skuId === PREMIUM_SKU_ID &&
                entitlement.guildId === guild.id &&
                entitlement.isActive()
        );

        entitlementCache.set(guild.id, {
            hasPremium,
            expiresAt: Date.now() + ENTITLEMENT_CACHE_TTL,
        });
        return hasPremium;
    })();

    entitlementRequests.set(guild.id, request);
    try {
        return await request;
    } finally {
        entitlementRequests.delete(guild.id);
    }
}

export function premiumRequiredReply(applicationId: string) {
    return {
        content:
            'This feature requires Guardian Premium for this server ($2.99/month). Subscribe to unlock reaction roles, backups, and tickets.',
        components: [
            new ActionRowBuilder<ButtonBuilder>().addComponents(
                new ButtonBuilder()
                    .setLabel('Get Guardian Premium')
                    .setStyle(ButtonStyle.Link)
                    .setURL(
                        `https://discord.com/application-directory/${applicationId}/store/${PREMIUM_SKU_ID}`
                    )
            ),
        ],
        ephemeral: true as const,
    };
}
