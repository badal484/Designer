import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import type { OutfitPlan } from '../../lib/types';

export function usePlans(from: string, to: string) {
  return useQuery({
    queryKey: ['planner', from, to],
    queryFn: async () => (await api<{ plans: OutfitPlan[] }>(`/planner?from=${from}&to=${to}`)).plans,
  });
}

function useInvalidatePlanner() {
  const queryClient = useQueryClient();
  // Wear counts feed the wardrobe and insights too.
  return () =>
    Promise.all(['planner', 'wardrobe', 'insights'].map((key) => queryClient.invalidateQueries({ queryKey: [key] })));
}

export function usePlanDay() {
  const invalidate = useInvalidatePlanner();
  return useMutation({
    mutationFn: ({ date, outfitId }: { date: string; outfitId: string }) =>
      api<{ plan: OutfitPlan }>(`/planner/${date}`, { method: 'PUT', json: { outfitId } }),
    onSuccess: invalidate,
  });
}

export function useClearDay() {
  const invalidate = useInvalidatePlanner();
  return useMutation({
    mutationFn: (date: string) => api<void>(`/planner/${date}`, { method: 'DELETE' }),
    onSuccess: invalidate,
  });
}

export function useMarkWorn() {
  const invalidate = useInvalidatePlanner();
  return useMutation({
    mutationFn: ({ date, worn }: { date: string; worn: boolean }) =>
      api<{ plan: OutfitPlan }>(`/planner/${date}/worn`, { method: 'POST', json: { worn } }),
    onSuccess: invalidate,
  });
}
