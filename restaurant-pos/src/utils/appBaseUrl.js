export const getAppBaseUrl = () => {
  const basePath = import.meta.env.BASE_URL.replace(/\/$/, '');
  if (typeof window === 'undefined') return basePath || '/';
  return `${window.location.origin}${basePath}`;
};
