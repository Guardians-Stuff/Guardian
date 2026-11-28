import { Client } from 'discord.js';
import { pathToFileURL } from 'node:url';
import { loadFiles } from '../Functions/fileLoader.ts';

export async function loadEvents(client: Client) {
    console.log('Loading events...');
    const started = Date.now();
    const files = (await loadFiles('Events')).sort();
    let successCount = 0;
    let errorCount = 0;

    const imported = await Promise.all(
        files.map(async (file) => {
            try {
                const eventModule = await import(pathToFileURL(file).href);
                return { file, event: eventModule.default || eventModule };
            } catch (error) {
                console.error(`Error loading event ${file}:`, error);
                return { file, event: null };
            }
        })
    );

    for (const { file, event } of imported) {
        if (!event) {
            errorCount++;
            continue;
        }

        try {
            const execute = (...args: any[]) => event.execute(...args, client);

            if (event.rest) {
                if (event.once) client.rest.once(event.name, execute);
                else client.rest.on(event.name, execute);
            } else if (event.once) {
                client.once(event.name, execute);
            } else {
                client.on(event.name, execute);
            }

            successCount++;
        } catch (error) {
            console.error(`Error loading event ${file}:`, error);
            errorCount++;
        }
    }

    console.log(
        `Events loaded: ${successCount} success, ${errorCount} failed (${Date.now() - started}ms)`
    );
}
