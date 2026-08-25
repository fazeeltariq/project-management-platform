import { useCallback, useEffect, useState } from "react";
import { normalizeApiError } from "../api/errors.js";

export function useApiResource(loader, dependencies = [], options = {}) {
  const { enabled = true, initialData = null } = options;
  const [data, setData] = useState(initialData);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState(null);
  const [version, setVersion] = useState(0);

  const reload = useCallback(() => setVersion((value) => value + 1), []);

  useEffect(() => {
    let active = true;

    if (!enabled) {
      setLoading(false);
      return () => { active = false; };
    }

    setLoading(true);
    setError(null);

    Promise.resolve(loader())
      .then((result) => {
        if (active) setData(result);
      })
      .catch((requestError) => {
        if (active) setError(normalizeApiError(requestError));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
    // Callers control reloading through the dependency list and reload().
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...dependencies, enabled, version]);

  return { data, setData, loading, error, reload };
}
