export function adminCollectionTree(folders = []) {
  const byId = new Map(folders.map((folder) => [String(folder._id || folder.id), folder]));
  const children = new Map();
  for (const folder of folders) {
    const id = String(folder._id || folder.id);
    const parent = folder.parentId ? String(folder.parentId) : '';
    const key = parent && parent !== id && byId.has(parent) ? parent : '';
    children.set(key, [...(children.get(key) || []), id]);
  }
  const visited = new Set();
  function node(id) {
    if (visited.has(id)) return [];
    visited.add(id);
    return [{ ...byId.get(id), children: visit(id) }];
  }
  function visit(parent) { return (children.get(parent) || []).flatMap(node); }
  const roots = visit('');
  for (const id of byId.keys()) if (!visited.has(id)) roots.push(...node(id));
  return roots;
}
