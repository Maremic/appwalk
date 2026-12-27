import assert from 'node:assert/strict';
import test from 'node:test';
import { looksGeneratedId } from '../../src/browser/generated-id.js';

test('an id made up on each page load is recognised', () => {
  for (const id of [
    'task-add-textarea-zwdo486kh',
    'task-add-textarea-mwqwxgely',
    'task-add-textarea-116ss18n6',
    'v-12',
    'v-0-3-1',
    ':r1:',
    '«r2»',
    '_r_1_',
    'radix-:r3:',
    'headlessui-menu-button-4',
    'ember123',
    'field-3f2b8c1e-9d47-4c55-8a10-6f2f0a6f9b11',
  ]) {
    assert.equal(looksGeneratedId(id), true, id);
  }
});

test('an id an author wrote is kept, numbers and all', () => {
  for (const id of [
    'username',
    'labelTitle',
    'address2',
    'address-line-1',
    'item-12',
    'checkout_shipping_address',
    'subscription',
    'february2027',
    'order-1001',
    'html5',
  ]) {
    assert.equal(looksGeneratedId(id), false, id);
  }
});
