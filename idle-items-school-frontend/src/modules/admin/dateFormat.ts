type DateValue = string | null | undefined;

const dateOptions: Intl.DateTimeFormatOptions = {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
};

const dateTimeOptions: Intl.DateTimeFormatOptions = {
  ...dateOptions,
  hour: '2-digit',
  minute: '2-digit',
};

export function formatDate(value: DateValue): string {
  return value ? new Date(value).toLocaleDateString('zh-CN', dateOptions) : '-';
}

export function formatDateTime(value: DateValue): string {
  return value ? new Date(value).toLocaleString('zh-CN', dateTimeOptions) : '-';
}

export function formatDateTimeWithSeconds(value: DateValue): string {
  if (!value) return '-';
  return new Date(value).toLocaleString('zh-CN', { ...dateTimeOptions, second: '2-digit' });
}
