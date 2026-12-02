import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const rulesContent = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');
const blueprint = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'firebase-blueprint.json'), 'utf8'));

test('firestore.rules covers every collection in firebase-blueprint.json and enforces catch-all deny', () => {
  assert.ok(rulesContent.includes("rules_version = '2';"));
  assert.ok(rulesContent.includes('match /{document=**} {\n      allow read, write: if false;\n    }'));
  for (const collectionPath of Object.keys(blueprint.firestore)) {
    const rootCollection = collectionPath.split('/')[1];
    assert.ok(
      rulesContent.includes(`match /${rootCollection}/`),
      `Missing match block for ${collectionPath}`
    );
  }
});

test('firestore.rules enforces Dirty Dozen security invariants', () => {
  // 1. Admin email check requires email_verified == true
  assert.ok(rulesContent.includes('request.auth.token.email_verified == true'));
  // 2. PII orders collection forbids unauthenticated get/list
  const ordersBlock = rulesContent.split('match /orders/{orderId}')[1].split('match /orderTracking')[0];
  assert.ok(ordersBlock.includes('allow get: if isAdmin()'));
  assert.ok(ordersBlock.includes('allow list: if isAdmin()'));
  // 3. Order creation forces initial placed/pending state and atomic orderTracking write
  assert.ok(ordersBlock.includes("incoming().status == 'placed'"));
  assert.ok(ordersBlock.includes("incoming().codStatus == 'pending'"));
  assert.ok(ordersBlock.includes('existsAfter(/databases/$(database)/documents/orderTracking/$(orderId))'));
  // 4. OrderTracking & PhoneTracking forbid open list queries
  const trackingBlock = rulesContent.split('match /orderTracking/{orderId}')[1].split('match /phoneTrackings')[0];
  assert.ok(trackingBlock.includes('allow list: if isAdmin()'));
  // 5. Coupons forbid open list queries
  const couponsBlock = rulesContent.split('match /coupons/{couponId}')[1].split('match /storeConfig')[0];
  assert.ok(couponsBlock.includes('allow list: if isAdmin()'));
  // 6. Admins collection cannot be self-created by non-admins
  const adminsBlock = rulesContent.split('match /admins/{uid}')[1];
  assert.ok(adminsBlock.includes('allow create: if isAdmin()'));
});
