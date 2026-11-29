import { translationService } from './translationService.ts';
import { EmbedBuilder } from 'discord.js';

interface MaskResult {
    masked: string;
    commands: string[];
}


function maskSlashCommands(text: string): MaskResult {
    const cmdPattern = /\/[\w-]+/g;
    const commands = [...new Set(text.match(cmdPattern) || [])];
    let masked = text;
    commands.forEach((cmd, i) => {
        const escaped = cmd.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        masked = masked.replace(new RegExp(escaped, 'g'), `\u2063SLASH${i}\u2063`);
    });
    return { masked, commands };
}


function unmaskSlashCommands(text: string, commands: string[]): string {
    let result = text;
    commands.forEach((cmd, i) => {
        const fullPlaceholder = new RegExp(`\u2063SLASH${i}\u2063`, 'g');
        const fallbackPlaceholder = new RegExp(`SLASH${i}`, 'g');
        result = result.replace(fullPlaceholder, cmd).replace(fallbackPlaceholder, cmd);
    });
    return result;
}


export async function translateText(
    text: string | null | undefined,
    targetLang: string | null | undefined
): Promise<string> {
    if (!text || typeof text !== 'string' || !targetLang || targetLang.toLowerCase() === 'en') {
        return text || '';
    }


    const trimmedText = text.trim();
    if (trimmedText.length === 0 || trimmedText.length < 2) {
        return text;
    }

    try {
        const { masked, commands } = maskSlashCommands(text);
        const result = await translationService.translate(masked, targetLang);
        return unmaskSlashCommands(result, commands);
    } catch {
        return text;
    }
}


export async function translateResponse(
    response: any,
    targetLang: string | null | undefined
): Promise<any> {
    if (!response || !targetLang || targetLang.toLowerCase() === 'en') return response;

    try {
        const translated = {
            ...response,
            content: response.content || null,
            embeds: Array.isArray(response.embeds) ? [...response.embeds] : [],
        };

        if (translated.content) {
            translated.content = await translateText(translated.content, targetLang);
        }


        if (translated.embeds.length > 0) {
            const embedPromises = translated.embeds.map(async (embed: any) => {
                if (!(embed instanceof EmbedBuilder)) return embed;
                const data: any = embed.data || {};

                const [descTrans, titleTrans, authorTrans, footerTrans] = await Promise.all([
                    data.description
                        ? translateText(data.description, targetLang)
                        : Promise.resolve(null),
                    data.title ? translateText(data.title, targetLang) : Promise.resolve(null),
                    data.author?.name
                        ? translateText(data.author.name, targetLang)
                        : Promise.resolve(null),
                    data.footer?.text
                        ? translateText(data.footer.text, targetLang)
                        : Promise.resolve(null),
                ]);

                if (descTrans) embed.setDescription(descTrans);
                if (titleTrans) embed.setTitle(titleTrans);
                if (authorTrans) {
                    embed.setAuthor({
                        name: authorTrans,
                        iconURL: data.author.iconURL,
                        url: data.author.url,
                    });
                }
                if (footerTrans) {
                    embed.setFooter({
                        text: footerTrans,
                        iconURL: data.footer.iconURL,
                    });
                }


                if (data.fields?.length) {
                    const fieldPromises = data.fields.map(async (field: any) => {
                        const [nameTrans, valueTrans] = await Promise.all([
                            translateText(field.name, targetLang),
                            translateText(field.value, targetLang),
                        ]);
                        return {
                            name: nameTrans,
                            value: valueTrans,
                            inline: field.inline,
                        };
                    });
                    embed.setFields(await Promise.all(fieldPromises));
                }

                return embed;
            });

            translated.embeds = await Promise.all(embedPromises);
        }

        return translated;
    } catch {
        return response;
    }
}
