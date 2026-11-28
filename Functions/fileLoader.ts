import fs from 'node:fs/promises';
import path from 'node:path';

const SOURCE_FILE = /\.(ts|js|mts|mjs)$/;

export async function loadFiles(dirName: string): Promise<string[]> {
    const root = path.join(process.cwd(), dirName);
    const files: string[] = [];

    async function walk(dir: string): Promise<void> {
        let entries;
        try {
            entries = await fs.readdir(dir, { withFileTypes: true });
        } catch (error: any) {
            if (error?.code === 'ENOENT') return;
            throw error;
        }

        await Promise.all(
            entries.map(async (entry) => {
                const fullPath = path.join(dir, entry.name);
                if (entry.isDirectory()) {
                    await walk(fullPath);
                    return;
                }

                if (!entry.isFile()) return;
                if (entry.name.endsWith('.d.ts')) return;
                if (!SOURCE_FILE.test(entry.name)) return;
                files.push(fullPath);
            })
        );
    }

    await walk(root);
    return files;
}
