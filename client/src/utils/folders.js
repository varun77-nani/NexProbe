export function folderSubtreeIds(folders, rootId) {
  const ids = new Set([rootId]);
  let previousSize;
  do {
    previousSize = ids.size;
    folders.forEach((folder) => { if (ids.has(folder.parentId)) ids.add(folder._id); });
  } while (ids.size !== previousSize);
  return ids;
}

export function matchingTreeIds(collections, requests, query) {
  const term = query.trim().toLowerCase();
  if (!term) return null;
  const collectionIds = new Set();
  const folderIds = new Set();
  const requestIds = new Set();
  for (const collection of collections) {
    const folders = collection.folders || [];
    const byId = new Map(folders.map((folder) => [folder._id, folder]));
    const matchingBranches = new Set();
    const collectionMatches = `${collection.name} ${collection.description || ''}`.toLowerCase().includes(term);
    if (collectionMatches) collectionIds.add(collection._id);
    function includeFolder(id) {
      const visited = new Set();
      while (id && byId.has(id) && !visited.has(id)) {
        visited.add(id);
        folderIds.add(id);
        id = byId.get(id).parentId;
      }
      collectionIds.add(collection._id);
    }
    for (const folder of folders) {
      if (collectionMatches || folder.name.toLowerCase().includes(term)) {
        for (const id of folderSubtreeIds(folders, folder._id)) { folderIds.add(id); matchingBranches.add(id); }
        includeFolder(folder._id);
      }
    }
    for (const request of requests) {
      if (request.collectionId !== collection._id) continue;
      if (collectionMatches || matchingBranches.has(request.folderId) || `${request.name} ${request.url} ${request.method}`.toLowerCase().includes(term)) {
        requestIds.add(request._id);
        collectionIds.add(collection._id);
        includeFolder(request.folderId);
      }
    }
  }
  return { collectionIds, folderIds, requestIds };
}
