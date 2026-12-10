export function parseDelimited(text: string, delimiter: string): string[][] {
    return text
        .split(/\r?\n/)
        .filter((line) => line.trim().length > 0)
        .map((line) => {
            const cells: string[] = [];
            let current = '';
            let quoted = false;

            for (let index = 0; index < line.length; index++) {
                const char = line[index];

                if (char === '"') {
                    if (quoted && line[index + 1] === '"') {
                        current += '"';
                        index++;
                    } else {
                        quoted = !quoted;
                    }
                } else if (char === delimiter && !quoted) {
                    cells.push(current.trim());
                    current = '';
                } else {
                    current += char;
                }
            }

            cells.push(current.trim());
            return cells;
        });
}
