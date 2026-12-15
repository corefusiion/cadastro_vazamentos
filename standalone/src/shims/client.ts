// Shim standalone de "@hatch/space-sdk/client": o front foi escrito para o
// Space; fora dele, as ações vão para o servidor próprio em POST /actions.
import { QueryClient } from "@tanstack/react-query";

export const spaceQueryClient = new QueryClient();

export function setFailureNoticeText(): void {
  // No standalone, os erros já aparecem junto aos controles (onError).
}

export function createActionClient<T>(): T {
  return new Proxy(
    {},
    {
      get(_alvo, nome) {
        return async (args: unknown = {}) => {
          const resp = await fetch("/actions", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: String(nome), args }),
          });
          const dados = (await resp.json().catch(() => ({}))) as {
            error?: string;
          };
          if (!resp.ok) throw new Error(dados.error ?? `Erro ${resp.status} no servidor.`);
          return dados;
        };
      },
    },
  ) as T;
}

export type ApiResponse<T, K extends keyof T> = T[K] extends (
  ...args: never[]
) => Promise<infer R>
  ? R
  : never;
