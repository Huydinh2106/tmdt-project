"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createScenario, deleteScenario, listScenarios, updateScenario } from "./repository";
import { useSiteScenarioStore } from "./store";
import type { ScenarioDraft, SiteScenario } from "./types";

export function scenarioListKey(userId: string | null) {
  return ["site-scenarios", userId] as const;
}

export function useScenarioList(userId: string | null, enabled = true) {
  return useQuery({
    queryKey: scenarioListKey(userId),
    queryFn: ({ signal }) => listScenarios(signal),
    enabled: Boolean(userId) && enabled,
    staleTime: 5 * 60_000,
  });
}

function upsertInCache(list: SiteScenario[] | undefined, item: SiteScenario): SiteScenario[] {
  const rest = (list ?? []).filter((entry) => entry.id !== item.id);
  return [item, ...rest];
}

export function useScenarioMutations(userId: string | null) {
  const queryClient = useQueryClient();
  const key = scenarioListKey(userId);
  const forgetScenario = useSiteScenarioStore((state) => state.forgetScenario);

  const save = useMutation({
    mutationFn: (input: { draft: ScenarioDraft; name: string; note: string | null }) =>
      createScenario(input.draft, { name: input.name, note: input.note }),
    onSuccess: (item) => queryClient.setQueryData<SiteScenario[]>(key, (list) => upsertInCache(list, item)),
  });

  const update = useMutation({
    mutationFn: (input: { id: string; patch: Parameters<typeof updateScenario>[1] }) =>
      updateScenario(input.id, input.patch),
    onSuccess: (item) => queryClient.setQueryData<SiteScenario[]>(key, (list) => upsertInCache(list, item)),
  });

  const remove = useMutation({
    mutationFn: (id: string) => deleteScenario(id),
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<SiteScenario[]>(key);
      queryClient.setQueryData<SiteScenario[]>(key, (list) => (list ?? []).filter((entry) => entry.id !== id));
      forgetScenario(id);
      return { previous };
    },
    onError: (_error, _id, context) => {
      if (context?.previous) queryClient.setQueryData(key, context.previous);
    },
    onSettled: () => void queryClient.invalidateQueries({ queryKey: key }),
  });

  return { save, update, remove };
}
