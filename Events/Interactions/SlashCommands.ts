import { ChatInputCommandInteraction } from 'discord.js';
import { UsersManager } from '../../Classes/UsersManager.ts';
import { GuildsManager } from '../../Classes/GuildsManager.ts';
import { hasPremiumGuildEntitlement, premiumRequiredReply } from '../../Functions/premium.ts';

function requiresPremium(interaction: ChatInputCommandInteraction): boolean {
    if (interaction.commandName === 'backup' || interaction.commandName === 'reactionrole') {
        return true;
    }

    const subcommand = interaction.options.getSubcommand(false);
    if (interaction.commandName === 'ticket') return subcommand !== 'close';
    if (interaction.commandName === 'ticket_admin') return subcommand !== 'disable';

    return false;
}

export default {
    name: 'interactionCreate',
    /**
     * @param {ChatInputCommandInteraction} interaction
     * @param {Client} client
     */
    async execute(interaction: ChatInputCommandInteraction, client: any) {
        if (!interaction.isChatInputCommand()) return;

        const command = client.commands.get(interaction.commandName);

        if (!command) {
            console.error(`No command matching ${interaction.commandName} was found.`);
            return;
        }

        // Fetch user and guild data
        let dbUser = null;
        let dbGuild = null;
        let guildFetchFailed = false;

        if (interaction.guild) {
            try {
                dbGuild = await GuildsManager.fetch(interaction.guild.id);
            } catch (error) {
                console.error('Error fetching guild data:', error);
                guildFetchFailed = true;
            }

            try {
                dbUser = await UsersManager.fetch(interaction.user.id, interaction.guild.id);
            } catch (error) {
                console.error('Error fetching user data:', error);
            }
        }

        try {
            if (
                interaction.guild &&
                requiresPremium(interaction) &&
                !hasPremiumGuildEntitlement(interaction)
            ) {
                await interaction.reply(premiumRequiredReply(interaction.applicationId));
                return;
            }

            const isSetupExempt = ['help', 'setup'].includes(interaction.commandName);

            if (interaction.guild && guildFetchFailed && interaction.commandName !== 'help') {
                await interaction.reply({
                    content:
                        "I couldn't verify this server's setup right now. Please try again shortly.",
                    ephemeral: true,
                });
                return;
            }

            if (interaction.guild && !isSetupExempt && !dbGuild?.setup) {
                await interaction.reply({
                    content: 'This server needs to be set up first. Please run `/setup`.',
                    ephemeral: true,
                });
                return;
            }

            // Handle subcommands vs regular commands
            const subcommandGroup = interaction.options.getSubcommandGroup(false);
            const subcommand = interaction.options.getSubcommand(false);

            if (subcommandGroup !== null || subcommand !== null) {
                // This has subcommands (either group or individual)
                const subcommandFullName = subcommandGroup
                    ? `${interaction.commandName}.${subcommandGroup}.${subcommand}`
                    : `${interaction.commandName}.${subcommand}`;
                const commandToExecute = subcommandGroup
                    ? client.subCommands.get(subcommandFullName)
                    : client.subCommands.get(subcommandFullName);

                if (commandToExecute && commandToExecute.execute) {
                    await commandToExecute.execute(interaction, client, dbGuild?.document, dbUser?.document);
                } else {
                    console.error(`No subcommand matching ${subcommandFullName} was found.`);
                    const errorMessage = {
                        content: 'This subcommand is not available!',
                        ephemeral: true,
                    };

                    if (interaction.replied || interaction.deferred) {
                        await interaction.followUp(errorMessage);
                    } else {
                        await interaction.reply(errorMessage);
                    }
                }
            } else {
                // This is a regular command (no subcommands)
                await command.execute(interaction, client, dbGuild?.document, dbUser?.document);
            }
        } catch (error) {
            console.error(`Error executing ${interaction.commandName}:`, error);

            const errorMessage = {
                content: 'There was an error while executing this command!',
                ephemeral: true
            };

            if (interaction.replied || interaction.deferred) {
                await interaction.followUp(errorMessage);
            } else {
                await interaction.reply(errorMessage);
            }
        }
    }
};
