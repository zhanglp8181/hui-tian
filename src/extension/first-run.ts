import { saveShortcut } from '@src/store';
import { setLanguage, t } from '@src/ui/i18n';

export async function addFirstShortcuts(id?: string): Promise<void> {
  await setLanguage('auto');
  // A fresh install gets an editable draft. Keep legacy shortcut migration idempotent.
  if (!id)
    await saveShortcut({
      id: 'hui-tian-fill',
      name: 'fill',
      description: t('panel.starter.fill'),
      text: t('panel.starter.fillText'),
    });
  await saveShortcut({
    ...(id ? { id } : {}),
    name: 'summarize',
    description: t('panel.starter.summarize'),
    text: t('panel.starter.summarizeText'),
  });
}
