import { Rectangle } from 'recharts';

/** Hover overlay for weight chart bars — matches portfolio / profitability bar charts (stroke + glow). */
export default function ActiveWhatIfWeightBar(props) {
  const { x, y, width, height, fill } = props;
  return (
    <Rectangle
      x={x}
      y={y}
      width={width}
      height={height}
      radius={[4, 4, 0, 0]}
      fill={fill}
      stroke="var(--accent)"
      strokeWidth={2}
    />
  );
}
