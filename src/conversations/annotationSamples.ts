export const body =
	'Keep the **first retry** at `30 seconds`. Double the delay after each failure.\n\nStop after five attempts and move the job to the error queue.'
// ReactMarkdown separates rendered paragraphs with one newline.
const plain = body.replace(/[*`]/g, '').replaceAll('\n\n', '\n')
function sample(id: string, quote: string, comment: string) {
	const start = plain.indexOf(quote)
	return { id, quote, comment, range: { start, end: start + quote.length } }
}
export const samples = [
	sample('a', 'first retry', 'Should this be configurable?'),
	sample('b', 'Double the delay', 'Cap it at **five minutes**.'),
	sample('c', 'error queue', ''),
	sample('d', 'retry at 30 seconds', 'Use jitter here.'),
	sample('e', 'five attempts', 'Count the initial request?'),
]
