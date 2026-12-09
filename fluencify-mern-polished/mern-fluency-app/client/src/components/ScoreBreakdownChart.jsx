import { METRICS } from "../utils/metrics.js";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";

export default function ScoreBreakdownChart({ breakdown }) {
  if (!breakdown) return null;
  const data = Object.entries(breakdown).map(([key, value]) => ({
    name: METRICS.find((m) => m.key === key)?.label || key.replace(/_/g, " "),
    value,
  }));

  return (
    <ResponsiveContainer width="100%" height={260}>
      <BarChart data={data} layout="vertical" margin={{ left: 40 }}>
        <XAxis type="number" stroke="#5f6b80" />
        <YAxis type="category" dataKey="name" stroke="#5f6b80" width={140} />
        <Tooltip contentStyle={{ background: "#fff", border: "1px solid #dfe3ee", color: "#1b2030" }} />
        <Bar dataKey="value" fill="#5566e6" radius={[0, 6, 6, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}
