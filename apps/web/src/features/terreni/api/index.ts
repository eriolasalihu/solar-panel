import { terreniHttp } from './http/terreniHttp';
import type { TerreniApi } from './TerreniApi';

export type { PhotoMeta, TerreniApi } from './TerreniApi';
export { TerreniNotImplementedError } from './TerreniApi';
export { terreniHttp } from './http/terreniHttp';

export type TerreniApiKind = 'mock' | 'http';

/**
 * Which adapter the app runs on: VITE_TERRENI_API=mock shows the
 * prototype's demo data without a server (the frontend stream builds the
 * screens against it); anything else talks to the API.
 */
export const terreniApiKind = (): TerreniApiKind =>
  import.meta.env.VITE_TERRENI_API === 'mock' ? 'mock' : 'http';

/**
 * The mock behind the same interface, loaded on the first call: the demo
 * data and the engine (≈150 kB) never travel with the office app's main
 * bundle. Every method but eventsUrl returns a promise, so each one just
 * waits for the module.
 */
const lazyMock = (): TerreniApi => {
  let loading: Promise<TerreniApi> | null = null;
  const load = () =>
    (loading ??= import('./mock/terreniMock').then(
      (module) => new module.TerreniMockApi(),
    ));
  return new Proxy({} as TerreniApi, {
    get(_target, name: keyof TerreniApi) {
      if (name === 'eventsUrl') return () => null;
      return (...args: unknown[]) =>
        load().then((api) =>
          (api[name] as (...a: unknown[]) => unknown).apply(api, args),
        );
    },
  });
};

let instance: TerreniApi | null = null;

/** The one TerreniApi of the app (the mock keeps its state for the session). */
export function createTerreniApi(
  kind: TerreniApiKind = terreniApiKind(),
): TerreniApi {
  if (!instance) {
    instance = kind === 'mock' ? lazyMock() : terreniHttp;
  }
  return instance;
}

/** Tests: start again with a fresh adapter. */
export function resetTerreniApi() {
  instance = null;
}
