import assert from 'node:assert/strict';
import { deliver } from './delivery.mjs';

const event = Object.freeze({ id: 'evt-1' });
const failure = new Error('connection lost');

for (const responses of [[503, 204], [503, 503], [204], [400], [failure], [503, failure]]) {
  let attempts = 0;
  const result = deliver(event, async (received) => {
    assert.equal(received, event);
    const response = responses[attempts++];
    if (response === failure) throw failure;
    return response;
  });

  const expected = responses.at(-1);
  if (expected === failure) await assert.rejects(result, (error) => error === failure);
  else assert.equal(await result, expected);
  assert.equal(attempts, responses.length);
}

console.log('node check.mjs passed: retry, retry limit, other statuses and transport errors');
