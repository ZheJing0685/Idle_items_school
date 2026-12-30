export const fallbackCover = import.meta.env.BASE_URL + 'placeholder.png';

export const formatPrice = (price: number | string): string => {
  const numericPrice = Number(price || 0);
  return Number.isInteger(numericPrice) ? numericPrice.toString() : numericPrice.toFixed(2);
};
