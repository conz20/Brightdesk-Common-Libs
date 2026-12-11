import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, generateKeyPairSync, sign } from 'node:crypto';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { verifySignedManifest } = require('../src/release-manifest-signature.cjs');

function makeSignedDocument(document = { schemaVersion: 1, releaseVersion: '0.1.0' }) {
  const { publicKey, privateKey } = generateKeyPairSync('ed25519');
  const payload = Buffer.from(JSON.stringify(document), 'utf8');
  const signature = sign(null, payload, privateKey);
  const signatureDocument = Buffer.from(JSON.stringify({
    schemaVersion: 1,
    algorithm: 'Ed25519',
    keyId: 'brightdesk-release-test-2026',
    signature: signature.toString('base64')
  }), 'utf8');
  return {
    payload,
    signatureDocument,
    trustedKeys: { 'brightdesk-release-test-2026': publicKey.export({ type: 'spki', format: 'pem' }) },
    digest: createHash('sha256').update(payload).digest('hex')
  };
}

test('verifies an exact-byte Ed25519-signed JSON document and returns its digest', () => {
  const fixture = makeSignedDocument();
  const result = verifySignedManifest({
    manifestBytes: fixture.payload,
    signatureBytes: fixture.signatureDocument,
    trustedKeys: fixture.trustedKeys
  });

  assert.equal(result.valid, true);
  assert.equal(result.keyId, 'brightdesk-release-test-2026');
  assert.equal(result.sha256, fixture.digest);
  assert.deepEqual(result.manifest, { schemaVersion: 1, releaseVersion: '0.1.0' });
});

test('rejects a changed manifest even when its JSON meaning is similar', () => {
  const fixture = makeSignedDocument();
  const changed = Buffer.from(fixture.payload.toString('utf8') + '\n', 'utf8');

  assert.throws(() => verifySignedManifest({
    manifestBytes: changed,
    signatureBytes: fixture.signatureDocument,
    trustedKeys: fixture.trustedKeys
  }), error => error.code === 'RELEASE_SIGNATURE_INVALID');
});

test('rejects a signature created by a key that is not trusted', () => {
  const fixture = makeSignedDocument();
  const otherPair = generateKeyPairSync('ed25519');

  assert.throws(() => verifySignedManifest({
    manifestBytes: fixture.payload,
    signatureBytes: fixture.signatureDocument,
    trustedKeys: {
      'brightdesk-release-test-2026': otherPair.publicKey.export({ type: 'spki', format: 'pem' })
    }
  }), error => error.code === 'RELEASE_SIGNATURE_INVALID');
});

test('rejects unknown key identifiers and unsupported signature envelope fields', () => {
  const fixture = makeSignedDocument();
  const envelope = JSON.parse(fixture.signatureDocument.toString('utf8'));
  envelope.keyId = 'untrusted-key';
  assert.throws(() => verifySignedManifest({
    manifestBytes: fixture.payload,
    signatureBytes: Buffer.from(JSON.stringify(envelope)),
    trustedKeys: fixture.trustedKeys
  }), error => error.code === 'RELEASE_SIGNING_KEY_UNKNOWN');

  envelope.keyId = 'brightdesk-release-test-2026';
  envelope.extra = 'not-allowed';
  assert.throws(() => verifySignedManifest({
    manifestBytes: fixture.payload,
    signatureBytes: Buffer.from(JSON.stringify(envelope)),
    trustedKeys: fixture.trustedKeys
  }), error => error.code === 'RELEASE_SIGNATURE_ENVELOPE_INVALID');
});

test('rejects malformed base64, non-Ed25519 keys and invalid JSON after signature verification', () => {
  const fixture = makeSignedDocument();
  const envelope = JSON.parse(fixture.signatureDocument.toString('utf8'));
  envelope.signature = 'not-base64';
  assert.throws(() => verifySignedManifest({
    manifestBytes: fixture.payload,
    signatureBytes: Buffer.from(JSON.stringify(envelope)),
    trustedKeys: fixture.trustedKeys
  }), error => error.code === 'RELEASE_SIGNATURE_ENVELOPE_INVALID');

  const rsa = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const signature = sign(null, fixture.payload, rsa.privateKey);
  envelope.signature = signature.toString('base64');
  assert.throws(() => verifySignedManifest({
    manifestBytes: fixture.payload,
    signatureBytes: Buffer.from(JSON.stringify(envelope)),
    trustedKeys: { 'brightdesk-release-test-2026': rsa.publicKey.export({ type: 'spki', format: 'pem' }) }
  }), error => error.code === 'RELEASE_SIGNING_KEY_INVALID');

  const invalidJson = Buffer.from('{', 'utf8');
  const validInvalidJsonSignature = sign(null, invalidJson, generateKeyPairSync('ed25519').privateKey);
  const publicKeyFixture = generateKeyPairSync('ed25519');
  const invalidSignature = Buffer.from(JSON.stringify({
    schemaVersion: 1, algorithm: 'Ed25519', keyId: 'brightdesk-release-test-2026',
    signature: sign(null, invalidJson, publicKeyFixture.privateKey).toString('base64')
  }));
  assert.throws(() => verifySignedManifest({
    manifestBytes: invalidJson,
    signatureBytes: invalidSignature,
    trustedKeys: { 'brightdesk-release-test-2026': publicKeyFixture.publicKey.export({ type: 'spki', format: 'pem' }) }
  }), error => error.code === 'RELEASE_MANIFEST_INVALID');
  assert.equal(validInvalidJsonSignature.length, 64);
});

test('rejects oversized, empty and incorrectly typed manifest inputs', () => {
  const fixture = makeSignedDocument();
  assert.throws(() => verifySignedManifest({
    manifestBytes: Buffer.alloc(0),
    signatureBytes: fixture.signatureDocument,
    trustedKeys: fixture.trustedKeys
  }), error => error.code === 'RELEASE_MANIFEST_SIZE_INVALID');
  assert.throws(() => verifySignedManifest({
    manifestBytes: Buffer.alloc(1_048_577),
    signatureBytes: fixture.signatureDocument,
    trustedKeys: fixture.trustedKeys
  }), error => error.code === 'RELEASE_MANIFEST_SIZE_INVALID');
  assert.throws(() => verifySignedManifest({
    manifestBytes: fixture.payload.toString('utf8'),
    signatureBytes: fixture.signatureDocument,
    trustedKeys: fixture.trustedKeys
  }), error => error.code === 'RELEASE_MANIFEST_INPUT_INVALID');
});
