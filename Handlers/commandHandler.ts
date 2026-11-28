import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { SlashCommandSubcommandBuilder } from 'discord.js';
import { loadFiles } from '../Functions/fileLoader.ts';
import { GuardianClient } from '../types.ts';

const REGISTER_HASH_PATH = path.join(process.cwd(), '.command-register-hash');
const COMMANDS_ROOT = path.join(process.cwd(), 'Commands');

let loadPromise: Promise<void> | null = null;
let commandPayload: any[] = [];
let payloadHash = '';
let loadedSuccessfully = false;

function isSubcommandFile(file: string): boolean {
    const base = path.basename(file);
    const ext = path.extname(base);
    const name = base.slice(0, -ext.length);
    return name.includes('.');
}

function categoryFor(file: string): string {
    const relative = path.relative(COMMANDS_ROOT, file);
    const [category] = relative.split(path.sep);
    if (!category || category.includes('.')) return 'unknown';
    return category.toLowerCase();
}

async function loadCommandsOnce(client: GuardianClient): Promise<void> {
    console.log('Loading commands...');
    const started = Date.now();
    const files = await loadFiles('Commands');
    const entrypoints = files.filter((file) => !isSubcommandFile(file)).sort();
    const skipped = files.length - entrypoints.length;

    client.commands.clear();
    client.subCommands.clear();
    commandPayload = [];

    let successCount = 0;
    let errorCount = 0;

    const imported = await Promise.all(
        entrypoints.map(async (file) => {
            try {
                const command = (await import(pathToFileURL(file).href)).default;
                return { file, command };
            } catch (error) {
                console.error(`Error loading command ${file}:`, error);
                return { file, command: null };
            }
        })
    );

    for (const { file, command } of imported) {
        if (!command) {
            errorCount++;
            continue;
        }

        try {
            command.category = categoryFor(file);

            if (command.subCommands) {
                for (const subcommand of command.subCommands) {
                    client.subCommands.set(
                        `${command.data.name}.${subcommand.data.name}`,
                        subcommand
                    );
                }
            }

            if (command.data instanceof SlashCommandSubcommandBuilder) continue;

            client.commands.set(command.data.name, command);
            commandPayload.push(command.data.toJSON());
            successCount++;
        } catch (error) {
            console.error(`Error loading command ${file}:`, error);
            errorCount++;
        }
    }

    payloadHash = createHash('sha256').update(JSON.stringify(commandPayload)).digest('hex');
    loadedSuccessfully = successCount > 0;

    console.log(
        `Commands ready: ${successCount} loaded, ${errorCount} failed, ${skipped} subcommands via parents (${Date.now() - started}ms)`
    );
}

export function loadCommands(client: GuardianClient): Promise<void> {
    if (!loadPromise) {
        loadPromise = loadCommandsOnce(client).catch((error) => {
            loadPromise = null;
            throw error;
        });
    }
    return loadPromise;
}

export async function syncCommands(client: GuardianClient): Promise<void> {
    await loadCommands(client);

    if (!client.application || !loadedSuccessfully) return;

    let previousHash = '';
    try {
        previousHash = (await fs.readFile(REGISTER_HASH_PATH, 'utf8')).trim();
    } catch {
        // First run, or the cache file was removed.
    }

    if (previousHash === payloadHash) {
        console.log('Slash commands unchanged, skipping Discord registration');
        return;
    }

    console.log(`Registering ${commandPayload.length} slash commands with Discord...`);
    const started = Date.now();
    try {
        await client.application.commands.set(commandPayload);
        await fs.writeFile(REGISTER_HASH_PATH, payloadHash, 'utf8');
        console.log(`Slash commands registered (${Date.now() - started}ms)`);
    } catch (error) {
        console.error('Error setting commands:', error);
    }
}
