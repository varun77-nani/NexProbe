export function folderSubtreeIds(folders, rootId) {
  const ids = new Set([rootId]);
  let previousSize;
  do {
    previousSize = ids.size;
    folders.forEach((folder) => { if (ids.has(folder.parentId)) ids.add(folder._id); });
  } while (ids.size !== previousSize);
  return ids;
}
