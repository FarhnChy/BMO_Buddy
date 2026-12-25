import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

function guestBrowser() {
  const data = new Map();
  const localStorage = { getItem: k => data.has(k) ? data.get(k) : null, setItem: (k, v) => data.set(k, v) };
  const context = { window: {fridgeMode:'guest'}, localStorage, location: { origin:'https://example.com' }, URL, Date };
  vm.runInNewContext(readFileSync(new URL('../public/guest.js', import.meta.url), 'utf8'), context);
  return context;
}

test('guest batches merge only by barcode and date and reject conflicting edits', async () => {
  const {window} = guestBrowser();
  const api = window.bmoGuestApi;
  const add = (date, quantity = 2, path = '/api/inventory') => api(path, {
    method:path === '/api/inventory' ? 'POST' : 'PATCH',
    body:JSON.stringify({name:'Milk', barcode:'1234', quantity, expires_on:date})
  });
  const tomorrow = window.fridgeDate(1);
  await add(tomorrow);
  await add(tomorrow);
  await add(window.fridgeDate(-1));
  await add(window.fridgeDate(4));
  await assert.rejects(add('2030-02-30'), /valid expiration/);
  await assert.rejects(add(tomorrow, 96), /99/);
  await assert.rejects(add(tomorrow, 2, '/api/inventory/2'), /already exist/);
  assert.equal((await api('/api/inventory')).length, 3);
  const status = await api('/api/status');
  assert.equal(status.inventory_count, 8);
  assert.equal(status.expiring_count, 4);
});

test('guest inventory stays local and supports add, edit, and removal', async () => {
  const context = guestBrowser();
  const api = context.window.bmoGuestApi;
  assert.equal((await api('/api/inventory')).length, 0);
  await api('/api/inventory', { method:'POST', body:JSON.stringify({name:'Yogurt', quantity:2}) });
  const item = (await api('/api/inventory')).find(i => i.name === 'Yogurt');
  await api(`/api/inventory/${item.id}`, {method:'PATCH', body:JSON.stringify({name:'Yogurt', quantity:3})});
  await api(`/api/inventory/${item.id}`, {method:'DELETE'});
  assert.equal((await api('/api/inventory')).find(i => i.id === item.id).quantity, 2);
  await api(`/api/inventory/${item.id}?all=1`, {method:'DELETE'});
  assert.equal((await api('/api/inventory')).some(i => i.id === item.id), false);
  await assert.rejects(api('/api/products/lookup', {method:'POST'}), /unavailable/);
  assert.equal((await api('/api/status')).temperature_f, null);
  await api('/api/inventory', {method:'POST', body:JSON.stringify({name:'Private',quantity:1})});
  context.window.fridgeMode = 'demo';
  assert.equal((await api('/api/inventory')).length, 3);
  assert.equal((await api('/api/inventory')).some(i => i.name === 'Private'), false);
  await api('/api/inventory/1', {method:'DELETE'});
  context.window.fridgeMode = 'guest';
  assert.equal((await api('/api/inventory'))[0].name, 'Private');
  context.window.fridgeMode = 'demo';
  assert.equal((await api('/api/temperature-history?hours=24')).points.length, 4);
});
