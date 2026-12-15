import { QueryClient } from "@tanstack/react-query";
import type { actions } from "./engine";

export function SafeAreaTopScrim() { return null; }
export const spaceQueryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, staleTime: 30_000, networkMode: "always" }, mutations: { networkMode: "always" } },
});

type Client = Record<string, (args: never) => Promise<unknown>>;
export type ApiRequest<C extends Client, K extends keyof C> = Parameters<C[K]>[0];
export type ApiResponse<C extends Client, K extends keyof C> = Awaited<ReturnType<C[K]>>;

export function createActionClient<A>() {
  type LocalClient = { [K in keyof A & keyof typeof actions]: (args: Parameters<typeof actions[K]>[0]) => Promise<Awaited<ReturnType<typeof actions[K]>>> };
  return new Proxy({} as LocalClient, {
    get(_, key) {
      if (typeof key !== "string" || key === "then") return undefined;
      return async (args: never) => {
        const { actions } = await import("./engine");
        if (!Object.hasOwn(actions, key)) throw new Error("找不到此操作。");
        const result = await actions[key as keyof typeof actions](args);
        if (["gradeWord", "setWordMastered", "toggleFavorite", "resetProgress"].includes(key)) {
          for (const name of ["word", "words", "home"]) void spaceQueryClient.invalidateQueries({ queryKey: [name], refetchType: "none" });
        }
        return result;
      };
    },
  });
}
