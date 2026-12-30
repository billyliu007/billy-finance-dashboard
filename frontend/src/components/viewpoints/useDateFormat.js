import { useMemo } from 'react';
import { useLanguage } from '../../contexts/LanguageContext.jsx';

/** Formatters for stored calendar dates (YYYY-MM-DD) in the app language; UTC keeps the day fixed. */
export default function useDateFormat() {
  const { language } = useLanguage();
  return useMemo(() => {
    const locale = language === 'zh' ? 'zh-CN' : 'en-US';
    const make = (options) => {
      const format = new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' });
      return (date) => format.format(new Date(`${date}T00:00:00Z`));
    };
    return {
      day: make({ month: 'short', day: 'numeric' }),
      fullDay: make({ year: 'numeric', month: 'short', day: 'numeric' }),
      month: make({ month: 'short' }),
      monthYear: make({ year: 'numeric', month: 'long' }),
    };
  }, [language]);
}
