export const CONSENT_VERSION = '2026-11-28';
export interface ConsentChoices {
  version: string;
  personalData: boolean;
  offer: boolean;
  marketing: boolean;
}
export const emptyConsents = (): ConsentChoices => ({ version: CONSENT_VERSION, personalData: false, offer: false, marketing: false });
export const requiredConsentsAccepted = (value: ConsentChoices) => value.version === CONSENT_VERSION && value.personalData && value.offer;
