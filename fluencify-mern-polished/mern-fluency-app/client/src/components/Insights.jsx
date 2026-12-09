export default function Insights({ items }) {
  if (!items?.length) return null;
  return (
    <div className="feedback-section">
      <h3>Personalised feedback</h3>
      <div className="feedback-list">
        {items.map((it, i) => <div className="feedback-item" key={i}><span>{String(i + 1).padStart(2, "0")}</span><p>{it.text}</p></div>)}
      </div>
    </div>
  );
}
