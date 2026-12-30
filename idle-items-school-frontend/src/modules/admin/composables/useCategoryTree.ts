import { computed, nextTick, ref, shallowRef, watch } from 'vue';
import type { TreeInstance, TreeNodeData } from 'element-plus';
import type { AdminCategory } from '@/types/admin';

interface CategoryNode extends AdminCategory {
  children?: CategoryNode[]
}

interface TreeBranch {
  expanded: boolean
  childNodes: TreeBranch[]
}

function buildTree(categories: AdminCategory[]): CategoryNode[] {
  // 先建索引再挂载子节点，兼容父分类排在子分类之后以及字符串形式的 parentId。
  const nodes = new Map<string, CategoryNode>();
  for (const category of categories) {
    nodes.set(String(category.id), { ...category, children: [] });
  }
  const roots: CategoryNode[] = [];
  for (const node of nodes.values()) {
    const parentId = node.parentId;
    const parent = parentId && parentId !== '0' ? nodes.get(String(parentId)) : undefined;
    if (parent) parent.children?.push(node);
    else roots.push(node);
  }
  for (const root of roots) {
    if (!root.children?.length) delete root.children;
  }
  return roots;
}

function setExpanded(nodes: TreeBranch[], expanded: boolean) {
  for (const node of nodes) {
    node.expanded = expanded;
    if (node.childNodes?.length) setExpanded(node.childNodes, expanded);
  }
}

export function useCategoryTree() {
  const treeRef = shallowRef<TreeInstance>();
  const treeFilterText = ref('');
  const allExpanded = ref(true);
  const selectedTreeKeys = ref<(number | string)[]>([]);
  const allCategories = ref<AdminCategory[]>([]);
  const level1Categories = computed(() => allCategories.value.filter(category => category.level === 1));
  const filteredTreeData = computed(() => buildTree(allCategories.value));

  watch(treeFilterText, value => treeRef.value?.filter(value));

  function filterTreeNode(value: string, data: TreeNodeData) {
    return !value || data.name.includes(value);
  }

  function handleCheckChange() {
    selectedTreeKeys.value = treeRef.value?.getCheckedKeys() || [];
  }

  function handleExpandAll() {
    allExpanded.value = !allExpanded.value;
    nextTick(() => setExpanded(treeRef.value?.store?.root?.childNodes || [], allExpanded.value));
  }

  function clearTreeSelection() {
    selectedTreeKeys.value = [];
    treeRef.value?.setCheckedKeys([]);
  }

  return {
    treeRef, treeFilterText, allExpanded, selectedTreeKeys, allCategories,
    level1Categories, filteredTreeData, filterTreeNode, handleCheckChange,
    handleExpandAll, clearTreeSelection,
  };
}
