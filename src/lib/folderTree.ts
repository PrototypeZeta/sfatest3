export interface FolderBase {
  id: string;
  code: string;
  name: string;
  status?: string;
  targetPeriod?: string | null;
  description?: string | null;
  accountId?: string;
  parentProjectId?: string | null;
  account?: { id: string; code?: string; name: string };
  owner?: { id?: string; name: string } | null;
}

export interface OppLike {
  id: string;
  projectId?: string | null;
  stage: string;
  probability?: number;
  amount: number;
}

export interface FolderTreeNode<F extends FolderBase, O extends OppLike> {
  folder: F;
  depth: number;
  directOpportunities: O[];
  children: Array<FolderTreeNode<F, O>>;
  totalAmount: number;
  weightedAmount: number;
  totalDealCount: number;
}

/**
 * Builds a multi-level folder tree with recursive deal counts and amount rollups.
 * Handles orphan/circular parent references safely by falling back to root level.
 */
export function buildFolderTree<F extends FolderBase, O extends OppLike>(
  folders: F[],
  opportunities: O[],
  getAmount: (o: O) => number = (o) => o.amount || 0
): Array<FolderTreeNode<F, O>> {
  const folderMap = new Map<string, F>();
  for (const f of folders) {
    folderMap.set(f.id, f);
  }

  const childrenMap = new Map<string | null, F[]>();
  for (const f of folders) {
    // Only nest under parent if parent exists in the same list and isn't self
    const parentId =
      f.parentProjectId && f.parentProjectId !== f.id && folderMap.has(f.parentProjectId)
        ? f.parentProjectId
        : null;
    const list = childrenMap.get(parentId) ?? [];
    list.push(f);
    childrenMap.set(parentId, list);
  }

  const oppsByFolder = new Map<string, O[]>();
  for (const opp of opportunities) {
    if (opp.projectId && folderMap.has(opp.projectId)) {
      const list = oppsByFolder.get(opp.projectId) ?? [];
      list.push(opp);
      oppsByFolder.set(opp.projectId, list);
    }
  }

  const visited = new Set<string>();

  const buildNode = (folder: F, depth: number): FolderTreeNode<F, O> => {
    visited.add(folder.id);
    const directOpportunities = oppsByFolder.get(folder.id) ?? [];
    const childFolders = (childrenMap.get(folder.id) ?? []).filter((cf) => !visited.has(cf.id));
    const children = childFolders.map((cf) => buildNode(cf, depth + 1));

    const directAmount = directOpportunities.reduce((sum, o) => sum + getAmount(o), 0);
    const directWeighted = directOpportunities.reduce(
      (sum, o) =>
        sum + (o.stage === 'CLOSED_LOST' ? 0 : (getAmount(o) * (o.probability ?? 0)) / 100),
      0
    );

    const totalAmount = directAmount + children.reduce((sum, c) => sum + c.totalAmount, 0);
    const weightedAmount =
      directWeighted + children.reduce((sum, c) => sum + c.weightedAmount, 0);
    const totalDealCount =
      directOpportunities.length + children.reduce((sum, c) => sum + c.totalDealCount, 0);

    return {
      folder,
      depth,
      directOpportunities,
      children,
      totalAmount,
      weightedAmount,
      totalDealCount,
    };
  };

  const roots = childrenMap.get(null) ?? [];
  const tree = roots.map((r) => buildNode(r, 0));

  // Catch any nodes stuck in a cycle
  for (const f of folders) {
    if (!visited.has(f.id)) {
      tree.push(buildNode(f, 0));
    }
  }

  return tree;
}

export interface FlatFolderOption {
  id: string;
  code: string;
  name: string;
  depth: number;
  indentLabel: string;
  pathLabel: string;
}

/**
 * Flattens a folder list in tree order for dropdowns (e.g. "　└ 量産フェーズ")
 * and breadcrumb paths (e.g. "次世代EV計画 / 量産フェーズ").
 */
export function flattenFolderOptions<F extends FolderBase>(
  folders: F[],
  excludeSubtreeOfId?: string
): FlatFolderOption[] {
  const tree = buildFolderTree(folders, []);
  const result: FlatFolderOption[] = [];

  const walk = (nodes: Array<FolderTreeNode<F, OppLike>>, trail: string[]) => {
    for (const node of nodes) {
      if (excludeSubtreeOfId && node.folder.id === excludeSubtreeOfId) {
        continue;
      }
      const nextTrail = [...trail, node.folder.name];
      const prefix =
        node.depth === 0 ? '' : `${'　'.repeat(Math.max(0, node.depth - 1))}└ `;
      result.push({
        id: node.folder.id,
        code: node.folder.code,
        name: node.folder.name,
        depth: node.depth,
        indentLabel: `${prefix}${node.folder.name}`,
        pathLabel: nextTrail.join(' / '),
      });
      walk(node.children, nextTrail);
    }
  };

  walk(tree, []);
  return result;
}

export function getFolderPathLabel<F extends FolderBase>(
  folderId: string | null | undefined,
  folders: F[]
): string | null {
  if (!folderId) return null;
  const map = new Map<string, F>();
  for (const f of folders) map.set(f.id, f);
  const parts: string[] = [];
  const seen = new Set<string>();
  let cur: string | null | undefined = folderId;
  while (cur && map.has(cur) && !seen.has(cur)) {
    seen.add(cur);
    const f: F | undefined = map.get(cur);
    if (!f) break;
    parts.unshift(f.name);
    cur = f.parentProjectId;
  }
  return parts.length > 0 ? parts.join(' / ') : null;
}
