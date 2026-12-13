# Signed release-manifest verification

## Purpose

Brightdesk uses a detached Ed25519 signature to authenticate the exact bytes of its customer-facing release manifest. The runtime verifies the signature before parsing or using package metadata.

The implementation is `src/release-manifest-signature.cjs`. It uses only Node.js built-in modules and works offline after the public key is included with the application.

## Signature envelope

The detached sidecar is UTF-8 JSON with exactly four fields:

~~~json
{
  "schemaVersion": 1,
  "algorithm": "Ed25519",
  "keyId": "brightdesk-release-2026",
  "signature": "BASE64_OF_64_SIGNATURE_BYTES"
}
~~~

The signature covers the exact bytes of the release manifest. Do not parse and serialise the manifest before verification. Whitespace, line-ending or byte changes invalidate the signature.

The runtime supports a small allow-list of public keys indexed by `keyId`. A new key may be introduced by shipping an application update that trusts both the old and new public keys. Remove the old key only after the release channel has completed the planned rotation. Never include a private key in Common-Libs, the Suite, a product repository, a customer installer or a log.

## Runtime usage

~~~js
const { verifySignedManifest } = require('./common-libs/release-manifest-signature.cjs');

const verified = verifySignedManifest({
  manifestBytes,
  signatureBytes,
  trustedKeys: {
    'brightdesk-release-2026': bundledReleasePublicKeyPem
  }
});

// Only use verified.manifest after this call succeeds.
~~~

The helper enforces strict UTF-8, JSON envelope fields, canonical base64, Ed25519 key type, a 1 MiB manifest limit, a 4 KiB signature-document limit, and a bounded public-key PEM. It returns the manifest and SHA-256 digest only after cryptographic verification succeeds.

## Freshness and downgrade protection

A valid signature proves who signed the bytes; it does not prove that the signed file is the newest one. The consuming application must compare the signed release version with its installed version and persist the highest accepted stable release version. Reject a lower version unless a separately reviewed, explicit downgrade flow authorises it. Do not use a local wall-clock timestamp as the only replay defence.

## Signing

Signing belongs in the Brightdesk Suite release workflow, not in this library. The release workflow must read the private Ed25519 key only from a protected GitHub Actions secret, sign the final manifest after all 66 artifacts have been collected and verified, and immediately verify the signature with the matching public key. Pull-request checks must use disposable test keys generated in memory; they must never access production signing secrets.

No production key is included in this repository. A production release remains blocked until the owner has securely provisioned the protected private key and the matching public key has been reviewed and bundled with the Suite.

## Tests

Tests generate throwaway Ed25519 key pairs in memory and cover valid signatures, exact-byte tampering, untrusted key IDs, malformed envelopes, non-Ed25519 keys, invalid JSON and input-size limits. No production key or network access is required.
