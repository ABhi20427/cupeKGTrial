import { useEffect, useState } from 'react';

// credits.json is fetched once per page load and shared by every caller.
let creditsPromise = null;

function loadCredits() {
  if (!creditsPromise) {
    creditsPromise = fetch('/assets/images/credits.json')
      .then((res) => (res.ok ? res.json() : {}))
      .catch(() => ({}));
  }
  return creditsPromise;
}

export function useImageCredit(id) {
  const [credit, setCredit] = useState(null);

  useEffect(() => {
    let active = true;
    if (!id) {
      setCredit(null);
      return undefined;
    }
    loadCredits().then((all) => {
      if (active) setCredit(all[id] || null);
    });
    return () => {
      active = false;
    };
  }, [id]);

  return credit;
}
