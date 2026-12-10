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
      stroke="#67e8f9"
      strokeWidth={2}
      style={{ filter: 'drop-shadow(0 0 8px rgba(56, 189, 248, 0.45))' }}
    />
  );
}
