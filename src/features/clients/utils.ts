export function normalizeClientPhone(phone: string | undefined): string | null {
  const digits = (phone ?? '').replace(/\D/g, '');
  const normalized = /^\d{10,11}$/.test(digits) ? `55${digits}` : digits;
  return /^55[1-9]\d{9,10}$/.test(normalized) ? normalized : null;
}

export function displayBirthDate(value: string): string {
  if (!value) return 'Não informado';
  const [year, month, day] = value.split('-');
  return `${day}/${month}/${year}`;
}

export function displayClientPhone(value: string | undefined): string {
  const normalized = normalizeClientPhone(value);
  if (!normalized) return value || 'Não informado';
  const local = normalized.slice(2);
  return `(${local.slice(0, 2)}) ${local.slice(2, -4)}-${local.slice(-4)}`;
}

export function normalizeSearch(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR').trim();
}

export function displayDocument(value: string | undefined, type: 'PF' | 'PJ'): string {
  if (!value) return 'Não informado';
  if (type === 'PJ') return value.replace(/^(.{2})(.{3})(.{3})(.{4})(.{2})$/, '$1.$2.$3/$4-$5');
  return value.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4');
}

export function displayRegistrationDate(value: string | undefined): string {
  if (!value) return 'Não informado';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Não informado';
  return new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Recife' }).format(date);
}
