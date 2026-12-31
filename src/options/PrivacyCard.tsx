import { t } from '@src/ui/i18n';
import { SettingsCard } from './SettingsCard';

export function PrivacyCard() {
  return (
    <SettingsCard title={t('privacy.title')} className="flex flex-col gap-3">
      <p>{t('privacy.summary')}</p>
      <a className="self-start text-sm text-nb-link underline" href="/PRIVACY.txt" target="_blank" rel="noreferrer">
        {t('privacy.policy')}
      </a>
    </SettingsCard>
  );
}
