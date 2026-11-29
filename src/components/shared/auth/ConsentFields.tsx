import { useId } from 'react';
import type { ConsentChoices } from '@/lib/consents';

export default function ConsentFields({ value, onChange, disabled = false }: {
  value: ConsentChoices; onChange: (value: ConsentChoices) => void; disabled?: boolean;
}) {
  const id = useId();
  const linkClass = 'text-flux underline decoration-flux/40 underline-offset-4 hover:decoration-flux focus-visible:outline focus-visible:outline-2 focus-visible:outline-flux';
  return <fieldset disabled={disabled} className="consent-fields my-5 min-w-0 space-y-3 text-[13px] leading-relaxed text-fog">
    <legend className="sr-only">Согласия и условия</legend>
    <label htmlFor={id + '-personal'} className="flex cursor-pointer items-start gap-3">
      <input id={id + '-personal'} type="checkbox" checked={value.personalData} onChange={event => onChange({ ...value, personalData: event.target.checked })} className="mt-0.5 h-4 w-4 shrink-0 accent-flux" required />
      <span>Даю <a href="/legal/personal-data" target="_blank" rel="noopener noreferrer" className={linkClass}>согласие на обработку персональных данных</a> и ознакомлен с <a href="/legal/privacy" target="_blank" rel="noopener noreferrer" className={linkClass}>политикой конфиденциальности</a>.</span>
    </label>
    <label htmlFor={id + '-offer'} className="flex cursor-pointer items-start gap-3">
      <input id={id + '-offer'} type="checkbox" checked={value.offer} onChange={event => onChange({ ...value, offer: event.target.checked })} className="mt-0.5 h-4 w-4 shrink-0 accent-flux" required />
      <span>Принимаю условия <a href="/legal/offer" target="_blank" rel="noopener noreferrer" className={linkClass}>публичной оферты</a>.</span>
    </label>
    <label htmlFor={id + '-marketing'} className="flex cursor-pointer items-start gap-3">
      <input id={id + '-marketing'} type="checkbox" checked={value.marketing} onChange={event => onChange({ ...value, marketing: event.target.checked })} className="mt-0.5 h-4 w-4 shrink-0 accent-flux" />
      <span>Согласен получать <a href="/legal/marketing" target="_blank" rel="noopener noreferrer" className={linkClass}>новости и рекламные предложения MyCOO</a> по email. Необязательно.</span>
    </label>
  </fieldset>;
}
