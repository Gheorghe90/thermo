import { t } from '@/lib/i18n';
/** Copyright and third-party notice, shown on the sign-in page and in Settings › About. */
export function Legal({ className = '' }: { className?: string }) {
  const year = new Date().getFullYear();
  return (
    <p className={`text-xs leading-relaxed text-muted ${className}`}>
      © {year} Heatly. {t('All rights reserved. Heatly is an independent app and is not affiliated with or endorsed by TECH Sterowniki. It uses the third-party eModul API (emodul.eu) with your own eModul account; eModul and TECH are trademarks of their respective owners.')} {t('Outside weather: Open-Meteo.com (CC BY 4.0).')}
    </p>
  );
}
