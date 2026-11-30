type RenderWorldDirtyListener = (
  worldName: string | null,
  userId: number | null,
  seq: number
) => void;

const renderSubscribers = new Set<RenderWorldDirtyListener>();
let renderWorldSeq = 0;

export function getRenderWorldSeq(): number {
  return renderWorldSeq;
}

export function subscribeRenderWorldEvents(listener: RenderWorldDirtyListener): () => void {
  renderSubscribers.add(listener);
  return () => renderSubscribers.delete(listener);
}

export function notifyRenderWorldDirty(
  worldName?: string | null,
  userId?: number | null
): void {
  renderWorldSeq++;
  const normalized = worldName ? worldName.toUpperCase() : null;
  const uid = typeof userId === "number" && Number.isFinite(userId) ? userId : null;
  const seq = renderWorldSeq;
  for (const listener of renderSubscribers) {
    listener(normalized, uid, seq);
  }
}
