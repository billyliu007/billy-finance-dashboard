import KpiIcon from '../KpiIcon.jsx';
import { formatBaseCurrency, formatLocalDateTime, formatMaybeHidden, formatPercent } from '../../utils/formatters.js';
import { useLanguage } from '../../contexts/LanguageContext.jsx';

export default function PerformanceKpis({ hideValues, summary, baseCurrency = 'USD' }) {
  const { t } = useLanguage();
  const formatValue = (v) => formatBaseCurrency(v, baseCurrency);
  const formatDate = (point) => formatLocalDateTime(point.date, { includeSeconds: false });
  // A percentage, so it stays visible when values are hidden (see docs/intents/max-drawdown.md).
  const drawdown = summary.maxDrawdown;
  return (
    <div className="kpiRow kpiRow--items-5">
      <article className="miniKpi">
        <p>
          <KpiIcon type="latest" />
          <span>{t('netWorth.latestSnapshot')}</span>
        </p>
        <h3>{formatMaybeHidden(hideValues, formatValue, summary.latest.netWorth)}</h3>
        <small>
          {formatLocalDateTime(summary.latest.dateTimeLabel || summary.latest.recordedAtUtc || summary.latest.date, {
            includeSeconds: false,
          })}
        </small>
      </article>
      <article className="miniKpi">
        <p>
          <KpiIcon type="period" />
          <span>{t('netWorth.latestPeriodReturn')}</span>
        </p>
        <h3 className={summary.latestPeriodChangePct >= 0 ? 'pos' : 'neg'}>{formatPercent(summary.latestPeriodChangePct)}</h3>
        <small>
          {summary.latestPeriodStart
            ? `${formatLocalDateTime(summary.latestPeriodStart, { includeSeconds: false })} -> ${formatLocalDateTime(summary.latestPeriodEnd, { includeSeconds: false })}`
            : formatLocalDateTime(summary.latestPeriodEnd || summary.latestPeriodSubtitle, { includeSeconds: false })}
        </small>
      </article>
      <article className="miniKpi">
        <p>
          <KpiIcon type="peak" />
          <span>{t('netWorth.athNetWorth')}</span>
        </p>
        <h3 className="pos">{formatMaybeHidden(hideValues, formatValue, summary.peak.netWorth)}</h3>
        <small>
          {formatLocalDateTime(summary.peak.dateTimeLabel || summary.peak.recordedAtUtc || summary.peak.date, {
            includeSeconds: false,
          })}
        </small>
      </article>
      <article className="miniKpi">
        <p>
          <KpiIcon type="atl" />
          <span>{t('netWorth.atlNetWorth')}</span>
        </p>
        <h3 className="neg">{formatMaybeHidden(hideValues, formatValue, summary.bottom.netWorth)}</h3>
        <small>
          {formatLocalDateTime(summary.bottom.dateTimeLabel || summary.bottom.recordedAtUtc || summary.bottom.date, {
            includeSeconds: false,
          })}
        </small>
      </article>
      <article className="miniKpi">
        <p>
          <KpiIcon type="atl" />
          <span>{t('netWorth.maxDrawdown')}</span>
        </p>
        <h3 className={drawdown && drawdown.pct < 0 ? 'neg' : undefined}>
          {drawdown ? formatPercent(drawdown.pct) : '-'}
        </h3>
        <small>
          {drawdown && drawdown.pct < 0 ? `${formatDate(drawdown.peak)} -> ${formatDate(drawdown.trough)} · ` : ''}
          {t('netWorth.drawdownNotAdjusted')}
        </small>
      </article>
    </div>
  );
}
