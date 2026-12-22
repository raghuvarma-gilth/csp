/**
 * Red-Black Tree — a self-balancing BST using Red (#dc2626) and Black (#111827) nodes.
 *
 * Every frame preserves valid parent pointers and highlights every node with its
 * true Red or Black colour (plus `"R"` / `"B"` badge) so recolouring and rotations
 * are unmistakable on the 3D stage.
 *
 * Invariants enforced:
 *   1. Every node is either Red or Black.
 *   2. The root is always Black.
 *   3. Every null leaf (NIL) is Black.
 *   4. A Red node never has a Red child.
 *   5. Every path from a node to any descendant NIL has the same black-height.
 */

import { emptyTreeFrame, layoutTree, treeFrame, type LayoutTreeNode } from "../frames";
import { C, type Hex, type LabContext, type NodeId, type TreeFrame } from "../types";

export const RB_RED: Hex = "#dc2626";
export const RB_BLACK: Hex = "#111827";

type RBColor = "red" | "black";

interface RBNode {
  id: number;
  value: number;
  color: RBColor;
  left: RBNode | null;
  right: RBNode | null;
  parent: RBNode | null;
}

interface RbtState {
  root: RBNode | null;
  nextId: number;
}

const state = (ctx: LabContext): RbtState => {
  if (!ctx.rbt) ctx.rbt = { root: null, nextId: 0 } satisfies RbtState;
  return ctx.rbt as RbtState;
};

const isRed = (node: RBNode | null): boolean => node !== null && node.color === "red";

const colorHex = (color: RBColor): Hex => (color === "red" ? RB_RED : RB_BLACK);

const setLeft = (parent: RBNode, child: RBNode | null): void => {
  parent.left = child;
  if (child) child.parent = parent;
};

const setRight = (parent: RBNode, child: RBNode | null): void => {
  parent.right = child;
  if (child) child.parent = parent;
};

const attach = (s: RbtState, parent: RBNode | null, prev: RBNode, next: RBNode | null): void => {
  if (!parent) {
    s.root = next;
    if (next) next.parent = null;
    return;
  }
  if (parent.left === prev) setLeft(parent, next);
  else setRight(parent, next);
};

const rotateLeft = (s: RbtState, x: RBNode): RBNode => {
  const y = x.right as RBNode;
  const p = x.parent;
  setRight(x, y.left);
  setLeft(y, x);
  attach(s, p, x, y);
  return y;
};

const rotateRight = (s: RbtState, y: RBNode): RBNode => {
  const x = y.left as RBNode;
  const p = y.parent;
  setLeft(y, x.right);
  setRight(x, y);
  attach(s, p, y, x);
  return x;
};

const collectHighlights = (
  node: RBNode | null,
  overrides: Record<NodeId, Hex>,
  out: Record<NodeId, Hex> = {},
): Record<NodeId, Hex> => {
  if (!node) return out;
  out[node.id] = overrides[node.id] ?? colorHex(node.color);
  collectHighlights(node.left, overrides, out);
  collectHighlights(node.right, overrides, out);
  return out;
};

const blackHeight = (root: RBNode | null): number => {
  let bh = 0;
  let cur = root;
  while (cur) {
    if (cur.color === "black") bh += 1;
    cur = cur.left;
  }
  return bh + 1; // +1 for NIL leaf
};

/**
 * Capture one frame, colouring every node Red or Black (with optional transient
 * highlight overrides for descent or search pointers) and tagging each with `"R"` or `"B"`.
 */
const snap = (
  s: RbtState,
  overrides: Record<NodeId, Hex>,
  description: string,
  codeLine: number,
): TreeFrame => {
  const decorate = (node: RBNode | null): LayoutTreeNode | null =>
    node
      ? {
          id: node.id,
          value: node.value,
          left: decorate(node.left),
          right: decorate(node.right),
          badge: node.color === "red" ? "R" : "B",
        }
      : null;

  return treeFrame(layoutTree(decorate(s.root)), collectHighlights(s.root, overrides), description, codeLine);
};

const bstInsert = (
  s: RbtState,
  value: number,
  frames: TreeFrame[],
  narrate: boolean,
): RBNode | null => {
  if (!s.root) {
    const node: RBNode = { id: s.nextId++, value, color: "red", left: null, right: null, parent: null };
    s.root = node;
    if (narrate) {
      frames.push(
        snap(s, {}, `Insert ${value} as a RED node at the root (every new node starts RED).`, 1),
      );
    }
    return node;
  }

  let cur: RBNode | null = s.root;
  let parent: RBNode | null = null;
  while (cur) {
    parent = cur;
    if (narrate) {
      const relation = value < cur.value ? "<" : value > cur.value ? ">" : "=";
      frames.push(
        snap(
          s,
          { [cur.id]: C.inspect },
          `Compare ${value} ${relation} ${cur.value} (${cur.color.toUpperCase()})`,
          0,
        ),
      );
    }
    if (value < cur.value) cur = cur.left;
    else if (value > cur.value) cur = cur.right;
    else {
      if (narrate) {
        frames.push(snap(s, { [cur.id]: C.done }, `${value} is already in the tree — duplicate skipped.`, 0));
      }
      return null;
    }
  }

  const node: RBNode = { id: s.nextId++, value, color: "red", left: null, right: null, parent };
  if (value < parent!.value) setLeft(parent!, node);
  else setRight(parent!, node);

  if (narrate) {
    frames.push(
      snap(
        s,
        {},
        `Attach ${value} as a RED leaf under ${parent!.value} (${parent!.color.toUpperCase()}).`,
        1,
      ),
    );
  }
  return node;
};

const fixInsert = (s: RbtState, inserted: RBNode, frames: TreeFrame[], narrate: boolean): number => {
  let rotations = 0;
  let z: RBNode | null = inserted;

  while (z && z.parent && isRed(z.parent)) {
    const p = z.parent;
    const g = p.parent;
    if (!g) break;

    const parentIsLeft = p === g.left;
    const uncle = parentIsLeft ? g.right : g.left;

    if (isRed(uncle)) {
      if (narrate) {
        frames.push(
          snap(
            s,
            { [g.id]: C.inspect },
            `Red-Red violation at ${p.value} → ${z.value} with RED uncle ${uncle!.value}: recolour parent ${p.value} & uncle ${uncle!.value} BLACK, and grandparent ${g.value} RED.`,
            3,
          ),
        );
      }
      p.color = "black";
      uncle!.color = "black";
      g.color = "red";
      if (narrate) {
        frames.push(
          snap(
            s,
            {},
            `Recoloured ${p.value} and ${uncle!.value} BLACK; ${g.value} is now RED — continue checking up at ${g.value}.`,
            3,
          ),
        );
      }
      z = g;
      continue;
    }

    // Black uncle (including NIL): rotation needed.
    if (parentIsLeft) {
      if (z === p.right) {
        if (narrate) {
          frames.push(
            snap(
              s,
              { [p.id]: C.move },
              `Left-Right triangle with BLACK uncle: rotate parent ${p.value} LEFT to align straight down the left.`,
              4,
            ),
          );
        }
        z = p;
        rotateLeft(s, z);
        rotations += 1;
        if (narrate) {
          frames.push(
            snap(s, {}, `Rotated ${z.value} left — now it is a Left-Left line.`, 4),
          );
        }
      }
      const parentAfter = z.parent!;
      const grandAfter = parentAfter.parent!;
      if (narrate) {
        frames.push(
          snap(
            s,
            { [grandAfter.id]: C.move },
            `Left-Left line with BLACK uncle: recolour ${parentAfter.value} BLACK, ${grandAfter.value} RED, then rotate ${grandAfter.value} RIGHT.`,
            5,
          ),
        );
      }
      parentAfter.color = "black";
      grandAfter.color = "red";
      rotateRight(s, grandAfter);
      rotations += 1;
      if (narrate) {
        frames.push(
          snap(s, {}, `Rotated ${grandAfter.value} right: ${parentAfter.value} (BLACK) is now the subtree root.`, 5),
        );
      }
    } else {
      if (z === p.left) {
        if (narrate) {
          frames.push(
            snap(
              s,
              { [p.id]: C.move },
              `Right-Left triangle with BLACK uncle: rotate parent ${p.value} RIGHT to align straight down the right.`,
              6,
            ),
          );
        }
        z = p;
        rotateRight(s, z);
        rotations += 1;
        if (narrate) {
          frames.push(
            snap(s, {}, `Rotated ${z.value} right — now it is a Right-Right line.`, 6),
          );
        }
      }
      const parentAfter = z.parent!;
      const grandAfter = parentAfter.parent!;
      if (narrate) {
        frames.push(
          snap(
            s,
            { [grandAfter.id]: C.move },
            `Right-Right line with BLACK uncle: recolour ${parentAfter.value} BLACK, ${grandAfter.value} RED, then rotate ${grandAfter.value} LEFT.`,
            7,
          ),
        );
      }
      parentAfter.color = "black";
      grandAfter.color = "red";
      rotateLeft(s, grandAfter);
      rotations += 1;
      if (narrate) {
        frames.push(
          snap(s, {}, `Rotated ${grandAfter.value} left: ${parentAfter.value} (BLACK) is now the subtree root.`, 7),
        );
      }
    }
    break;
  }

  if (s.root && s.root.color === "red") {
    s.root.color = "black";
    if (narrate) {
      frames.push(
        snap(s, {}, `Root rule: recolour root ${s.root.value} BLACK so root is always BLACK.`, 8),
      );
    }
  }
  return rotations;
};

const ensureTree = (ctx: LabContext, values: number[]): RbtState => {
  const s = state(ctx);
  if (!s.root && values.length) {
    values.forEach((v) => {
      const node = bstInsert(s, v, [], false);
      if (node) fixInsert(s, node, [], false);
    });
  }
  return s;
};

/* -------------------------------------------------------------------------- */
/* Operations                                                                  */
/* -------------------------------------------------------------------------- */

export function rbtBuildFrames(values: number[], ctx: LabContext): TreeFrame[] {
  const s = state(ctx);
  s.root = null;
  s.nextId = 0;
  if (!values.length) return [emptyTreeFrame("Type some values to build a Red-Black tree from")];

  const frames: TreeFrame[] = [
    emptyTreeFrame(
      "Every inserted node begins RED (#dc2626). Recolouring or at most two rotations keep every path balanced in BLACK (#111827) height.",
    ),
  ];

  let rotations = 0;
  for (const v of values) {
    const node = bstInsert(s, v, frames, true);
    if (node) rotations += fixInsert(s, node, frames, true);
  }

  frames.push(
    snap(
      s,
      {},
      `Red-Black Tree complete: ${s.nextId} nodes, black-height ${blackHeight(s.root)}, ${rotations} total rotation${rotations === 1 ? "" : "s"}. Root is BLACK and no two RED nodes touch.`,
      8,
    ),
  );
  return frames;
}

export function rbtInsertFrames(values: number[], value: number, ctx: LabContext): TreeFrame[] {
  const s = ensureTree(ctx, values);
  if (!s.root) {
    const node = bstInsert(s, value, [], false);
    if (node) fixInsert(s, node, [], false);
    return [
      emptyTreeFrame("Starting from an empty Red-Black tree"),
      snap(s, {}, `Inserted ${value} as BLACK root.`, 8),
    ];
  }

  const frames: TreeFrame[] = [
    snap(s, {}, `Insert ${value}: descend as a BST, attach RED, then fix any Red-Red violation.`, 0),
  ];
  const node = bstInsert(s, value, frames, true);
  let rotations = 0;
  if (node) rotations = fixInsert(s, node, frames, true);

  frames.push(
    snap(
      s,
      {},
      node
        ? `Inserted ${value} (${rotations} rotation${rotations === 1 ? "" : "s"}). Black-height = ${blackHeight(s.root)}, all Red-Black rules hold.`
        : `${value} was already present — tree unchanged.`,
      8,
    ),
  );
  return frames;
}

export function rbtSearchFrames(values: number[], target: number, ctx: LabContext): TreeFrame[] {
  const s = ensureTree(ctx, values);
  if (!s.root) return [emptyTreeFrame("Tree is empty — nothing to search")];

  const frames: TreeFrame[] = [
    snap(
      s,
      {},
      `Search for ${target} starting at BLACK root ${s.root.value} (height ≤ 2·log₂(n+1) guarantees O(log n)).`,
      0,
    ),
  ];

  let cur: RBNode | null = s.root;
  let steps = 0;
  while (cur) {
    steps += 1;
    if (cur.value === target) {
      frames.push(
        snap(
          s,
          { [cur.id]: C.done },
          `Found ${target} (${cur.color.toUpperCase()} node) in ${steps} step${steps === 1 ? "" : "s"}.`,
          1,
        ),
      );
      return frames;
    }
    const dir = target < cur.value ? "left" : "right";
    frames.push(
      snap(
        s,
        { [cur.id]: C.inspect },
        `${target} ${target < cur.value ? "<" : ">"} ${cur.value} (${cur.color.toUpperCase()}) → go ${dir}`,
        target < cur.value ? 2 : 3,
      ),
    );
    cur = target < cur.value ? cur.left : cur.right;
  }

  frames.push(
    snap(
      s,
      {},
      `${target} is not in the Red-Black tree (reached NIL leaf after ${steps} comparison${steps === 1 ? "" : "s"}).`,
      4,
    ),
  );
  return frames;
}
