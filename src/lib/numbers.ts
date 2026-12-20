const UNITS = 'one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen'
	.concat(' seventeen eighteen nineteen')
	.split(' ');
const TENS = 'twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
const numberWord = (word: string) => {
	const unit = UNITS.indexOf(word) + 1;
	const ten = TENS.indexOf(word) + 1;
	return unit || (ten && (ten + 1) * 10);
};

function numbersIn(text: string): Set<string> {
	const found = new Set((text.match(/\d[\d,]*(\.\d+)?/g) ?? []).map((n) => String(Number(n.replaceAll(',', '')))));
	const lower = text.toLowerCase();
	const words = new RegExp(`\\b(?:(${TENS.join('|')})[- ])?(${[...UNITS, ...TENS].join('|')})\\b`, 'g');
	for (const [, ten = '', last = ''] of lower.matchAll(words)) found.add(String(numberWord(ten) + numberWord(last)));
	if (/\bdozen\b/.test(lower)) found.add('12');
	if (/\b(both|couple|pair|twice)\b/.test(lower)) found.add('2');
	return found;
}

/** Numbers in the bullet that are nowhere in the notes. The AI is told not to add any, and this catches it if it does. */
export function strayNumbers(text: string, notes: string): string[] {
	const known = numbersIn(notes);
	// “An hour” in the notes can fairly become “1 hour”.
	if (/\b(an?|once|single)\b/i.test(notes)) known.add('1');
	return [...numbersIn(text)].filter((number) => !known.has(number));
}
