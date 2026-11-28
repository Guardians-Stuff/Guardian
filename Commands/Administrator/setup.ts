import Discord, {
    SlashCommandBuilder,
    PermissionFlagsBits,
    ChatInputCommandInteraction,
    Client,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    StringSelectMenuOptionBuilder,
} from 'discord.js';
import EmbedGenerator from '../../Functions/embedGenerator.ts';
import Guilds from '../../Schemas/Guilds.ts';
import { GuildsManager } from '../../Classes/GuildsManager.ts';
import emojisConfig from '../../Config/emojis.json' assert { type: 'json' };

const yesEmoji = emojisConfig.emojis['yes-no'].yes;
const noEmoji = emojisConfig.emojis['yes-no'].no;

interface SetupStep {
    id: number;
    label: string;
    warningOnFailure: boolean;
    check: (dbGuild: any) => boolean;
}

const SETUP_STEPS: SetupStep[] = [
    {
        id: 0,
        label: 'Checking for permissions...',
        warningOnFailure: false,
        check: () => true,
    },
    {
        id: 1,
        label: "Checking Guardian's role position (should be above the roles it needs to manage)...",
        warningOnFailure: true,
        check: () => true,
    },
    {
        id: 2,
        label: 'Basic log channel',
        warningOnFailure: false,
        check: (g) => !!g?.logs?.basic_logs,
    },
    {
        id: 3,
        label: 'Mod log channel',
        warningOnFailure: false,
        check: (g) => !!g?.logs?.moderator,
    },
    {
        id: 4,
        label: 'Suggestions channel',
        warningOnFailure: false,
        check: (g) => !!g?.logs?.suggestionsChannel || !!g?.suggestion?.channel,
    },
    {
        id: 5,
        label: 'Announcement channel',
        warningOnFailure: false,
        check: (g) => !!g?.logs?.announcementChannel,
    },
    {
        id: 6,
        label: 'Giveaway channel',
        warningOnFailure: false,
        check: (g) => !!g?.logs?.giveawayChannel,
    },
    {
        id: 7,
        label: 'Suggestion system enabled',
        warningOnFailure: false,
        check: (g) => !!g?.suggestion?.enabled && !!g?.suggestion?.channel,
    },
    {
        id: 8,
        label: 'Ticket system',
        warningOnFailure: false,
        check: (g) =>
            !!g?.tickets?.enabled &&
            !!g?.tickets?.channel &&
            !!g?.tickets?.category &&
            !!g?.tickets?.role,
    },
    {
        id: 9,
        label: 'Finishing up...',
        warningOnFailure: false,
        check: () => true,
    },
];

export default {
    enabled: true,
    data: new SlashCommandBuilder()
        .setName('setup')
        .setDescription('Setup basic bot stuff.')
        .setDefaultMemberPermissions(
            PermissionFlagsBits.ManageChannels |
                PermissionFlagsBits.ManageRoles |
                PermissionFlagsBits.ViewAuditLog |
                PermissionFlagsBits.SendMessages
        )
        .setDMPermission(false),

    async execute(interaction: ChatInputCommandInteraction, client: Client, dbGuild: any) {
        if (!interaction.guild) return;

        // Check if setup is already completed
        if (dbGuild?.setup) {
            const embed = EmbedGenerator.basicEmbed()
                .setTitle('🛡️ Guardian Setup')
                .setColor('Yellow')
                .setDescription(
                    [
                        '```diff',
                        '! Setup has already been completed for this server !',
                        '```',
                        '',
                        `${yesEmoji} **Guardian is already configured and ready to use!**`,
                        '',
                        'If you need to make changes, use the specific configuration commands:',
                        '• `/logging setup` - Configure logging channels',
                        '• `/suggestion setup` - Configure suggestion system',
                        '• `/ticketadmin setup` - Configure ticket system',
                        '• `/autorole setup` - Configure auto roles',
                        '',
                        '> *Use `/help` to see all available configuration commands.*'
                    ].join('\n')
                );
            
            return interaction.reply({ embeds: [embed], ephemeral: true });
        }

        await interaction.reply({
            embeds: [generateEmbed(0, [], dbGuild)],
            components: getSetupComponents(dbGuild),
        });

        if (!interaction.guild.members.me?.permissions.has(PermissionFlagsBits.ModerateMembers)) {
            const embed = generateEmbed(0, [], dbGuild);
            embed
                .setColor('Red')
                .setDescription(
                    [
                        '```diff',
                        '- Bot is missing the Moderate Members permissions! -',
                        '```',
                        '',
                        `${noEmoji} Please grant the \`Administrator\` or \`Moderate Members\` permission to the bot's role and run \`/setup\` again.`,
                    ].join('\n')
                );
            return interaction.editReply({ embeds: [embed], components: [] });
        }

        await interaction.editReply({
            embeds: [generateEmbed(1, [0], dbGuild)],
            components: getSetupComponents(dbGuild),
        });

        const botRole = interaction.guild.roles.botRoleFor(client.user!);
        if (!botRole) {
            const embed = generateEmbed(1, [0], dbGuild);
            embed
                .setColor('Red')
                .setDescription(
                    `${noEmoji} Bot role not found. Please ensure the bot has a role in this server.`
                );
            await interaction.editReply({ embeds: [embed], components: [] });
            return;
        }

        // Get roles that the bot actually needs to manage
        const rolesToManage: string[] = [];
        if (dbGuild?.tickets?.role) rolesToManage.push(dbGuild.tickets.role);
        if (dbGuild?.autorole?.role) rolesToManage.push(dbGuild.autorole.role);
        if (dbGuild?.verification?.role) rolesToManage.push(dbGuild.verification.role);
        
        // Filter to only roles that exist and are above the bot
        const problematicRoles = interaction.guild.roles.cache.filter(
            (role) => 
                role.position > botRole.position && 
                !role.managed && 
                role.editable &&
                rolesToManage.includes(role.id)
        );
        
        if (problematicRoles.size > 0) {
            const roleNames = problematicRoles.map(r => r.name).join('`, `');
            const embed = generateEmbed(1, [0], dbGuild);
            embed
                .setColor('Yellow')
                .setDescription(
                    [
                        `\`\`\`fix\n! Bot role is below roles it needs to manage !\n\`\`\``,
                        '',
                        `⚠️ The bot cannot manage these roles: \`${roleNames}\``,
                        '',
                        '**How to fix:**',
                        "• Go to your server's roles settings",
                        "• Drag the Guardian bot's role **above** the roles listed above",
                        '• Run `/setup` again if you have issues',
                    ].join('\n')
                );
            return interaction.editReply({
                embeds: [embed],
                components: getSetupComponents(dbGuild),
            });
        }

        const completed: number[] = [0, 1];
        for (let i = 2; i < SETUP_STEPS.length; i++) {
            const step = SETUP_STEPS[i]!;
            if (step.check(dbGuild)) completed.push(step.id);
            await interaction.editReply({
                embeds: [generateEmbed(i + 1, completed, dbGuild)],
                components: getSetupComponents(dbGuild),
            });
            await new Promise((resolve) => setTimeout(resolve, 300));
        }

        await interaction.editReply({
            embeds: [generateEmbed(SETUP_STEPS.length, completed, dbGuild)],
            components: getSetupComponents(dbGuild),
        });

        // Mark guild as set up
        await Guilds.updateOne({ guild: interaction.guild.id }, { $set: { setup: true } });
        // Update the cached document as well
        if (dbGuild) dbGuild.setup = true;
    },
};

function generateEmbed(count: number, completed: number[], dbGuild: any) {
    const stepInfo = [
        'Ensures bot can modify/manage everything required.',
        'Checks if Guardian can actually manage your server roles.',
        'Needed for logging moderation/commands.',
        'Allows logging moderation actions.',
        'Suggestion posts will appear here.',
        'Important server announcements go here.',
        'Giveaway info & winners go here.',
        'Suggestion system POSTING support.',
        'Ticketing system for support, reports, etc.',
        'Finalize and save config.',
    ];

    let lines = [
        '```ansi',
        '\u001b[1;36m[ QUICK SETUP PROGRESS ]\u001b[0m',
        '```',
        '',
        '**Current server checks:**',
        '',
    ];

    SETUP_STEPS.forEach((step, idx) => {
        if (count < idx) return;

        let prefix = '🕓';
        if (count > idx) {
            if (completed.includes(step.id)) {
                prefix = yesEmoji;
            } else if (step.warningOnFailure) {
                prefix = '⚠️';
            } else {
                prefix = noEmoji;
            }
        }

        lines.push(
            [
                `**${prefix} [${idx + 1}/${SETUP_STEPS.length}]** \`${step.label}\``,
                `> _${stepInfo[idx]}_`,
            ].join('\n')
        );
    });

    if (count < SETUP_STEPS.length) {
        lines.push('\n*Proceeding through setup...*\n');
        lines.push('**Tip:** If a step fails, its reason and fix will be shown.');
    } else {
        lines.push(
            '',
            '```diff\n+ All system checks complete! +\n```',
            '🎉 **Guardian is fully configured! Use `/help` to further customize.**'
        );
    }

    if (count === 0) {
        lines.push(
            '',
            '**What the setup checks for:**',
            '• Permissions (Administrator, Manage Roles, etc)',
            '• Role position of the bot',
            '• Channels for logging, suggestions, announcements, giveaways',
            '• If suggestion and ticket systems are working',
            '',
            '> *Interact with the Settings button for quick-fix modals or configuration screens!*'
        );
    }

    return EmbedGenerator.basicEmbed(lines.join('\n')).setTitle('🛡️ Guardian Setup Wizard');
}

function getSetupComponents(dbGuild: any): ActionRowBuilder<ButtonBuilder>[] {
    const needsLogging =
        !dbGuild?.logs?.basic_logs ||
        !dbGuild?.logs?.moderator ||
        !dbGuild?.logs?.suggestionsChannel ||
        !dbGuild?.logs?.announcementChannel ||
        !dbGuild?.logs?.giveawayChannel;
    const needsSuggestion = !dbGuild?.suggestion?.enabled || !dbGuild?.suggestion?.channel;
    const needsTickets =
        !dbGuild?.tickets?.enabled ||
        !dbGuild?.tickets?.channel ||
        !dbGuild?.tickets?.category ||
        !dbGuild?.tickets?.role;

    const needsAnySetup = needsLogging || needsSuggestion || needsTickets;
    if (!needsAnySetup) return [];

    return [
        new ActionRowBuilder<ButtonBuilder>().addComponents(
            new ButtonBuilder()
                .setCustomId('setup_settings_button')
                .setLabel('Configure Settings')
                .setEmoji('⚙️')
                .setStyle(ButtonStyle.Primary)
        ),
    ];
}
