import '../helpers/unitEnv.js';
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { markNotificationsReadBody, notificationParams } from '../../src/controllers/notifications.controller.js';
import { NotificationKind } from '../../src/types/domain.js';
import { uuid } from '../helpers/fakes.js';

describe('notificationParams', () => {
  it('requires a uuid notificationId and rejects extra keys', () => {
    assert.equal(notificationParams.safeParse({ notificationId: uuid(1) }).success, true);
    assert.equal(notificationParams.safeParse({ notificationId: '1' }).success, false);
    assert.equal(notificationParams.safeParse({ notificationId: uuid(1), x: 1 }).success, false);
  });
});

describe('markNotificationsReadBody', () => {
  it('accepts an empty object or valid NotificationKind', () => {
    assert.deepEqual(markNotificationsReadBody.parse({}), {});
    for (const kind of Object.values(NotificationKind)) {
      assert.deepEqual(markNotificationsReadBody.parse({ kind }), { kind });
    }
  });

  it('rejects unknown kinds and extra fields', () => {
    assert.equal(markNotificationsReadBody.safeParse({ kind: 'bogus' }).success, false);
    assert.equal(markNotificationsReadBody.safeParse({ kind: NotificationKind.Listing, extra: true }).success, false);
  });
});
