export interface ReadingTime {
    /** Estimated reading time in minutes (`0` for empty content, otherwise at least `1`). */
    readonly minutes: number;
    /** Total counted words (prose + code). */
    readonly words: number;
}

export interface ReadingTimeOptions {
    /** Prose reading speed in words per minute (default: `220`). */
    readonly wordsPerMinute?: number | undefined;
    /** Code block reading speed in words/tokens per minute (default: `100`). */
    readonly codeWordsPerMinute?: number | undefined;
}

const DEFAULT_WPM = 220;
const DEFAULT_CODE_WPM = 100;

function countWords(text: string): number {
    const cleaned = text.trim();
    if (!cleaned) return 0;
    return cleaned.split(/\s+/).filter(Boolean).length;
}

function stripProseMarkdown(markdown: string): string {
    return markdown
        .replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, "")
        .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
        .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
        .replace(/`([^`]+)`/g, "$1")
        .replace(/<[^>]+>/g, " ")
        .replace(/^\s*#{1,6}\s+/gm, "")
        .replace(/^\s*[-*+>]\s+/gm, "")
        .replace(/[*_~|]/g, " ")
        .replace(/\s+/g, " ")
        .trim();
}

/**
 * Estimates build-time reading duration from raw markdown/MDX content.
 * Separates fenced code blocks from prose so code-heavy technical pages are
 * weighted accurately instead of being over- or under-estimated.
 */
export function estimateReadingTime(
    markdown: string,
    options: ReadingTimeOptions = {},
): ReadingTime {
    const wpm = Math.max(1, options.wordsPerMinute ?? DEFAULT_WPM);
    const codeWpm = Math.max(1, options.codeWordsPerMinute ?? DEFAULT_CODE_WPM);

    const proseLines: string[] = [];
    const codeLines: string[] = [];
    let inFence = false;

    for (const line of markdown.split(/\r?\n/)) {
        if (/^\s*(`{3,}|~{3,})/.test(line)) {
            inFence = !inFence;
            continue;
        }
        if (inFence) {
            codeLines.push(line);
        } else {
            proseLines.push(line);
        }
    }

    const proseWords = countWords(stripProseMarkdown(proseLines.join("\n")));
    const codeWords = countWords(codeLines.join(" "));
    const words = proseWords + codeWords;

    if (words === 0) {
        return { minutes: 0, words: 0 };
    }

    const totalMinutes = proseWords / wpm + codeWords / codeWpm;
    return {
        minutes: Math.max(1, Math.ceil(totalMinutes)),
        words,
    };
}

/** Formats a `ReadingTime` value into a concise human-readable label. */
export function formatReadingTime(readingTime: ReadingTime): string {
    if (readingTime.minutes <= 0) {
        return "< 1 min read";
    }
    return `${readingTime.minutes} min read`;
}
