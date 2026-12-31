/**
 * EncrySDK Node.js Demo (dummy data, in-memory store).
 * Demonstrates: create, search, edit (partial update), and delete.
 *
 * Uses host: 'localhost' for free local development — no license key or secrets needed.
 */

import { EncrySDK } from '@encrysdk/sdk';

const FIELDS_TO_ENCRYPT = ['email', 'phone', 'notes'];
const BLIND_INDEX_FIELDS = ['email'];
const KEY_ID = 'demo-k1';
const TENANT_SALT = 'demo_tenant';

// Simple in-memory stand-in for a database table (no files written to disk).
const db = new Map();

function findByEmailIndex(emailIdx) {
  for (const row of db.values()) {
    if (row.email_idx === emailIdx) {
      return row;
    }
  }
  return null;
}

async function main() {
  // 1. Initialize EncrySDK for local development.
  // In Node.js there is no browser URL, so pass host: 'localhost' explicitly.
  const vault = await EncrySDK.init({ host: 'localhost' });
  console.log('Initialized:', {
    mode: vault.license.mode,
    isEncryptionActive: vault.isEncryptionActive,
  });

  // In this demo we create a temporary key in memory so nothing is hardcoded or saved.
  // In a real app, create the key ONCE, store it in your secrets manager, and load it on start.
  const key = await vault.generateMasterKey();
  const keyMap = { [KEY_ID]: key };
  const blindKey = await vault.deriveBlindIndexKey(key);

  const encryptOptions = {
    fieldsToEncrypt: FIELDS_TO_ENCRYPT,
    blindIndexFields: BLIND_INDEX_FIELDS,
    key,
    keyId: KEY_ID,
    tenantSalt: TENANT_SALT,
  };

  // -------------------------------------------------------------------------
  // CREATE — encrypt dummy records and store ONLY result.data
  // -------------------------------------------------------------------------
  console.log('\n--- 1. CREATE ---');
  const dummyContacts = [
    {
      id: 'contact_1',
      name: 'Alice Example',
      email: 'alice@example.com',
      phone: '+1-555-0101',
      notes: 'Dummy contact for local demo.',
    },
    {
      id: 'contact_2',
      name: 'Bob Example',
      email: 'bob@example.com',
      phone: '+1-555-0102',
      notes: 'Second dummy record.',
    },
  ];

  for (const contact of dummyContacts) {
    const result = await vault.encryptRecord(contact, encryptOptions);
    db.set(result.data.id, result.data);
  }

  console.log('Stored row in DB (encrypted fields + email_idx):');
  console.log(db.get('contact_1'));

  // -------------------------------------------------------------------------
  // SEARCH — exact match via blind index (trimmed & case-insensitive)
  // -------------------------------------------------------------------------
  console.log('\n--- 2. SEARCH ---');
  const searchInput = '  ALICE@Example.com  ';
  const searchIdx = await vault.createBlindIndex(searchInput, blindKey, TENANT_SALT);
  console.log(`Blind index for "${searchInput}": ${searchIdx}`);

  const foundRow = findByEmailIndex(searchIdx);
  if (!foundRow) {
    throw new Error('Expected to find Alice by blind index.');
  }

  const decrypted = await vault.decryptRecord(foundRow, {
    fieldsToDecrypt: FIELDS_TO_ENCRYPT,
    keyMap,
    stripBlindIndexes: true,
  });
  console.log('Found & decrypted:', decrypted);

  // -------------------------------------------------------------------------
  // EDIT — pass existingRow on partial updates to preserve untouched fields
  // -------------------------------------------------------------------------
  console.log('\n--- 3. EDIT ---');
  const existingRow = db.get('contact_1');
  const updatedResult = await vault.encryptRecord(
    {
      phone: '+1-555-0199',
      notes: 'Updated dummy note.',
    },
    encryptOptions,
    existingRow
  );
  db.set(updatedResult.data.id, updatedResult.data);

  const afterEdit = await vault.decryptRecord(db.get('contact_1'), {
    fieldsToDecrypt: FIELDS_TO_ENCRYPT,
    keyMap,
    stripBlindIndexes: true,
  });
  console.log('After partial edit & decrypt:', afterEdit);
  console.log(
    'Email ciphertext preserved untouched:',
    existingRow.email === updatedResult.data.email
  );
  console.log(
    'email_idx preserved untouched:',
    existingRow.email_idx === updatedResult.data.email_idx
  );

  // -------------------------------------------------------------------------
  // DELETE — remove record and confirm search no longer matches
  // -------------------------------------------------------------------------
  console.log('\n--- 4. DELETE ---');
  const deleted = db.delete('contact_1');
  const searchAfterDelete = findByEmailIndex(searchIdx);
  console.log('Deleted contact_1:', deleted);
  console.log('Search result after delete:', searchAfterDelete);
  console.log('Remaining record count:', db.size);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
