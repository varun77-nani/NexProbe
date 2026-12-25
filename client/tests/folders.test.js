import assert from 'node:assert/strict';
import { test } from 'node:test';
import { folderSubtreeIds, matchingTreeIds } from '../src/utils/folders.js';

test('folder deletion includes descendants but not siblings', () => {
  const folders = [
    { _id: 'root', parentId: null },
    { _id: 'child', parentId: 'root' },
    { _id: 'grandchild', parentId: 'child' },
    { _id: 'sibling', parentId: null },
  ];
  assert.deepEqual([...folderSubtreeIds(folders, 'root')], ['root', 'child', 'grandchild']);
});

test('folder subtree traversal terminates for cyclic data', () => {
  const folders = [{ _id: 'a', parentId: 'b' }, { _id: 'b', parentId: 'a' }];
  assert.deepEqual([...folderSubtreeIds(folders, 'a')], ['a', 'b']);
});

test('tree search includes a matching request and its collection and folder ancestors', () => {
  const collections = [{ _id: 'c1', name: 'API', folders: [{ _id: 'f1', name: 'Users', parentId: null }, { _id: 'f2', name: 'Admin', parentId: 'f1' }] }, { _id: 'c2', name: 'Other', folders: [] }];
  const requests = [{ _id: 'r1', collectionId: 'c1', folderId: 'f2', name: 'Get profile', url: 'https://example.test', method: 'GET' }, { _id: 'r2', collectionId: 'c2', folderId: null, name: 'Other', url: 'https://example.test', method: 'POST' }, { _id: 'r3', collectionId: 'c1', folderId: 'f1', name: 'Unrelated', url: 'https://example.test', method: 'GET' }];
  const result = matchingTreeIds(collections, requests, 'PROFILE');
  assert.deepEqual([...result.collectionIds], ['c1']);
  assert.deepEqual([...result.folderIds], ['f2', 'f1']);
  assert.deepEqual([...result.requestIds], ['r1']);
});

test('tree search includes descendants of matching folders and terminates on cycles', () => {
  const collections = [{ _id: 'c', name: 'API', folders: [{ _id: 'a', name: 'Users', parentId: 'b' }, { _id: 'b', name: 'Nested', parentId: 'a' }] }];
  const requests = [{ _id: 'r', collectionId: 'c', folderId: 'b', name: 'List', url: 'https://example.test', method: 'GET' }];
  const result = matchingTreeIds(collections, requests, 'Users');
  assert.deepEqual(new Set(result.folderIds), new Set(['a', 'b']));
  assert.deepEqual([...result.requestIds], ['r']);
  assert.equal(matchingTreeIds(collections, requests, '  '), null);
});
