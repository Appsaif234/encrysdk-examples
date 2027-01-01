# EncrySDK Examples

Runnable Node.js example using the published [`@encrysdk/sdk`](https://www.npmjs.com/package/@encrysdk/sdk) package with dummy data—showing how to create, search, edit, and delete encrypted records.

## The problem

Storing sensitive user fields (emails, phone numbers, notes, IDs) in plain text increases the impact of database leaks, misconfigured backups, and exposed endpoints.

Naive encryption solves confidentiality at rest, but creates two immediate headaches in real apps:

- **Search breaks:** random IVs mean encrypting the same email twice produces different ciphertext, so `WHERE email = ?` stops working.
- **Updates break:** partial updates can accidentally wipe, double-encrypt, or re-hash untouched encrypted fields.

`@encrysdk/sdk` handles field-level AES-256-GCM encryption, deterministic HMAC-SHA256 blind indexes (`<field>_idx`) for exact-match lookup, and safe partial updates via `existingRow` using the native Web Crypto API.

## Install

Requires **Node.js 20 or newer**.

```bash
npm install
npm run demo
```

To install the SDK in your own project:

```bash
npm install @encrysdk/sdk
```

No license key is needed on `localhost`. A paid license is required in production.

## 5-minute quick start

```js
import { EncrySDK } from '@encrysdk/sdk';

// 1. Initialize (pass host: 'localhost' in Node.js for local development)
const vault = await EncrySDK.init({ host: 'localhost' });

// 2. Demo only: generate a key in memory.
// In production, create this ONCE, save it in your secrets manager, and load it on start.
const key = await vault.generateMasterKey();
const blindKey = await vault.deriveBlindIndexKey(key);

const options = {
  fieldsToEncrypt: ['email', 'phone', 'notes'],
  blindIndexFields: ['email'],
  key,
  keyId: 'k1',
  tenantSalt: 'my_app_prod',
};

// 3. Create — save ONLY result.data to your database
const created = await vault.encryptRecord(
  { id: 'u1', email: 'alice@example.com', phone: '+1-555-0101', notes: 'Hello' },
  options
);
await db.insert(created.data);

// 4. Search — exact match using the <field>_idx blind index
const emailIdx = await vault.createBlindIndex('  ALICE@Example.com ', blindKey, 'my_app_prod');
const row = await db.findByEmailIdx(emailIdx);

// 5. Edit — always pass the current DB row as existingRow
const updated = await vault.encryptRecord(
  { notes: 'Updated note' },
  options,
  row
);
await db.update('u1', updated.data);

// 6. Decrypt
const plain = await vault.decryptRecord(updated.data, {
  fieldsToDecrypt: ['email', 'phone', 'notes'],
  keyMap: { k1: key },
  stripBlindIndexes: true,
});
```

See [`demo.mjs`](./demo.mjs) for the full runnable script covering create, search, edit, and delete using dummy data and an in-memory `Map` (no database files or secrets written to disk).

## Limits

- **Not full legal compliance:** EncrySDK is one technical safeguard. You still need access control, logging, backups, key management, and breach response.
- **Only listed fields are encrypted:** Any field not in `fieldsToEncrypt` is saved as plain text. Keep your record `id` unencrypted.
- **Exact-match search only:** Blind indexes ignore leading/trailing spaces and letter case, and do not support partial/fuzzy (`LIKE '%...%'`) or range queries.
- **Types after decrypt:** Numbers, booleans, and objects come back as strings after decrypting; convert them back in your app.
- **Key storage is your responsibility:** This demo calls `generateMasterKey()` on every run so no secrets are stored. Real apps must generate the key once, store it separately from the database, and back it up—if the key is lost, encrypted data cannot be recovered.
- **After license expiry:** Once a production license expires past any grace window, **new records, previously plain-text records, and new files are saved unencrypted** (while existing encrypted records stay encrypted and readable, and edits to already-encrypted rows stay encrypted when you pass `existingRow`). Before decrypting a stored file, check for the 4-byte `VK01` header.
- **Do not commit secrets:** Never commit `.env` files, encryption keys, recovery phrases, `.lic` files, or real user databases.

## Links & contact

- **Website:** [https://encrysdk.aipromptech.com](https://encrysdk.aipromptech.com) *(replace with your custom domain before publishing)*
- **npm package:** [https://www.npmjs.com/package/@encrysdk/sdk](https://www.npmjs.com/package/@encrysdk/sdk)
- **Email:** [encrysdk@aipromptech.com](mailto:encrysdk@aipromptech.com)

## License

The example code in this repository is licensed under the [MIT License](./LICENSE).
The `@encrysdk/sdk` package itself is governed by its own license terms.
