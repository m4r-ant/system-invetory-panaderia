import test from 'node:test';
import assert from 'node:assert/strict';
import {decodeTotpSecret,matchTotpStep} from '../lib/totp.mjs';

test('TOTP coincide con el vector SHA-1 de RFC 6238 reducido a seis dígitos',()=>{
 const key=decodeTotpSecret('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ');
 assert.deepEqual(key,Buffer.from('12345678901234567890'));
 assert.equal(matchTotpStep(key,'287082',59_000),1);
 assert.equal(matchTotpStep(key,'287082',61_000),1);
 assert.equal(matchTotpStep(key,'287082',91_000),null);
 assert.equal(matchTotpStep(key,'94287082',59_000),null);
 assert.equal(decodeTotpSecret('INVALID'),null);
});
