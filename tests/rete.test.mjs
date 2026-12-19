import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../comune/rete.js';

test('ciò che il banco manda ad Anna lo apre solo Anna, anche se gli altri hanno il codice', async () => {
  const [banco, anna, luca] = await Promise.all([0, 1, 2].map(async () => R.apriIdentita(await R.creaIdentita())));
  const { seme } = await R.chiaviTavolo('blackjack', 'BABCDEF');
  const chiuso = await R.sigilla(await R.chiaveCoppia(banco.priv, anna.pub, seme), 'c', 'asso');
  assert.equal(await R.dissigilla(await R.chiaveCoppia(anna.priv, banco.pub, seme), 'c', chiuso), 'asso');
  await assert.rejects(async () => R.dissigilla(await R.chiaveCoppia(luca.priv, banco.pub, seme), 'c', chiuso));
  await assert.rejects(async () => R.dissigilla(await R.chiaveCoppia(anna.priv, banco.pub, seme), 'altro', chiuso));
  assert.notEqual(anna.pid, luca.pid);
  assert.equal((await R.apriIdentita(anna.jwk)).pid, anna.pid);
});

test('codici', () => { for (let i = 0; i < 500; i++) { assert.match(R.nuovoCodice('B'), /^B[A-HJ-NP-Z]{6}$/); assert.match(R.nuovoCodice(''), /^[A-HJ-NP-Z]{6}$/) } });
