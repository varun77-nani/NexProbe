import assert from 'node:assert/strict';
import { test } from 'node:test';
import { folderSubtreeIds } from '../src/utils/folders.js';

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
