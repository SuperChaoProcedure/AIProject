import type { ToastItem } from '../hooks/useFittingRoom';

export function Toasts({ items }: { items: ToastItem[] }) {
  if (!items.length) return null;
  return (
    <div className="toast-stack" role="status" aria-live="polite">
      {items.map((item) => (
        <div key={item.id} className={`toast toast-${item.kind}`}>
          <i className="toast-dot" />
          <span>{item.text}</span>
        </div>
      ))}
    </div>
  );
}
