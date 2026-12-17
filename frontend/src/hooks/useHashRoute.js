import { useEffect, useState } from 'react';

export function useHashRoute(routes) {
  const read = () => {
    const name = window.location.hash.replace(/^#\/?/, '');
    return routes.includes(name) ? name : routes[0];
  };
  const [route, setRoute] = useState(read);
  useEffect(() => {
    const update = () => setRoute(read());
    window.addEventListener('hashchange', update);
    return () => window.removeEventListener('hashchange', update);
  });
  return route;
}
