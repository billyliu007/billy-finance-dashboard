import { useLanguage } from '../../contexts/LanguageContext.jsx';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Rectangle,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatMaybeHidden, formatMoney } from '../../utils/formatters.js';

const CHART_GRID_STROKE = 'var(--separator)';
const CHART_AXIS_TICK = { fill: 'var(--label-2)', fontSize: 12 };
const CHART_TOOLTIP_STYLE = {
  backgroundColor: 'var(--bg-elevated)',
  border: '0.5px solid var(--separator)',
  borderRadius: '10px',
  color: 'var(--label)',
};
const POS_BAR = 'var(--green)';
const NEG_BAR = 'var(--red)';

function ActiveAttributionBar(props) {
  const { x, y, width, height, fill } = props;
  return (
    <Rectangle
      x={x}
      y={y}
      width={width}
      height={height}
      radius={4}
      fill={fill}
      stroke="var(--accent)"
      strokeWidth={2}
    />
  );
}

export default function AttributionBarChart({ data, xKey, hideValues }) {
  const { t } = useLanguage();
  return (
    <div className="profitabilityChartArea profitabilityChartArea--md">
      <ResponsiveContainer>
        <BarChart data={data}>
          <CartesianGrid stroke={CHART_GRID_STROKE} vertical={false} />
          <XAxis dataKey={xKey} tick={CHART_AXIS_TICK} />
          <YAxis
            tick={CHART_AXIS_TICK}
            tickFormatter={(v) => formatMaybeHidden(hideValues, formatMoney, Number(v) || 0, '')}
          />
          <Tooltip
            formatter={(value) => [
              formatMaybeHidden(hideValues, formatMoney, Number(value) || 0, t('app.hidden')),
              t('profitability.realizedPl'),
            ]}
            contentStyle={CHART_TOOLTIP_STYLE}
            labelStyle={{ color: 'var(--label)' }}
            itemStyle={{ color: 'var(--label)' }}
            cursor={false}
          />
          <ReferenceLine y={0} stroke="var(--separator-strong)" />
          <Bar dataKey="realizedPnl" name={t('profitability.realizedPl')} activeBar={<ActiveAttributionBar />}>
            {(data || []).map((entry, index) => (
              <Cell key={`bar-${index}`} fill={entry.realizedPnl >= 0 ? POS_BAR : NEG_BAR} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
