/**
 * 絵文字コード(:rocket:など)をUnicode絵文字(🚀)に変換
 */
const emojiMap: Record<string, string> = {
    ':rocket:': '🚀',
    ':rage:': '😡',
    ':zany_face:': '🤪',
    ':alien:': '👽',
    ':grin:': '😁',
    ':poop:': '💩',
    ':fire:': '🔥',
    ':star:': '⭐',
    ':cry:': '😢',
    ':heart:': '❤️',
    ':thumbsup:': '👍',
    ':thumbsdown:': '👎',
    ':clap:': '👏',
    ':muscle:': '💪',
    ':eyes:': '👀',
    ':thinking:': '🤔',
    ':sunglasses:': '😎',
    ':laughing:': '😆',
    ':sob:': '😭',
    ':sweat_smile:': '😅',
};

export function convertEmojiCodes(text: string): string {
    let result = text;
    for (const [code, emoji] of Object.entries(emojiMap)) {
        result = result.replaceAll(code, emoji);
    }
    return result;
}
