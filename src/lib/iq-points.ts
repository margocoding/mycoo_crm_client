export const formatIqPoints = (value: number) =>
  `${value.toLocaleString('ru-RU', { maximumFractionDigits: 2 })} IQ points`;
