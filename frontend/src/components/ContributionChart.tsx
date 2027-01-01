import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { php } from '../utils/format';

export function ContributionChart({ zy, icy, dark }: { zy: number; icy: number; dark: boolean }) {
  const axis = dark ? '#cbd5e1' : '#475569';
  const grid = dark ? '#334155' : '#e2e8f0';
  return (
    <ResponsiveContainer>
      <BarChart data={[{ name: 'Zy', amount: zy }, { name: 'Icy', amount: icy }]}>
        <CartesianGrid stroke={grid} strokeDasharray="3 3" />
        <XAxis dataKey="name" stroke={axis} tick={{ fill: axis }} />
        <YAxis stroke={axis} tick={{ fill: axis }} tickFormatter={(value) => php(value)} width={72} />
        <Tooltip
          formatter={(value) => php(Number(value))}
          contentStyle={{
            background: dark ? '#0b1c33' : '#ffffff',
            borderColor: dark ? '#334155' : '#e2e8f0',
            color: dark ? '#f8fafc' : '#0f172a',
          }}
        />
        <Bar dataKey="amount" fill="#0f766e" radius={[8, 8, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}
