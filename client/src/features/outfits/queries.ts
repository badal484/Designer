import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import type { Outfit, OutfitPiece, SuggestedOutfit, Weather } from '../../lib/types';

export const OUTFITS_KEY = ['outfits'] as const;

export function useOutfits() {
  return useQuery({ queryKey: OUTFITS_KEY, queryFn: async () => (await api<{ outfits: Outfit[] }>('/outfits')).outfits });
}

export function useWeather(city: string) {
  return useQuery({
    queryKey: ['weather', city.trim().toLowerCase()],
    queryFn: async () => (await api<{ weather: Weather | null }>(`/weather${city.trim() ? `?city=${encodeURIComponent(city.trim())}` : ''}`)).weather,
    staleTime: 10 * 60_000,
  });
}

export interface GenerateInput {
  occasion: string;
  city?: string;
  notes?: string;
  avoid?: string[][];
}

export function useGenerateOutfits() {
  return useMutation({
    mutationFn: (input: GenerateInput) =>
      api<{ outfits: SuggestedOutfit[]; items: OutfitPiece[]; weather: Weather | null }>('/outfits/generate', { method: 'POST', json: input }),
  });
}

export function useSaveOutfit() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { title: string; itemIds: string[]; occasion?: string; reason?: string; source?: 'ai' | 'manual' }) =>
      (await api<{ outfit: Outfit }>('/outfits', { method: 'POST', json: input })).outfit,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: OUTFITS_KEY }),
  });
}

export function useUpdateOutfit() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...changes }: { id: string; title?: string; favorite?: boolean }) =>
      (await api<{ outfit: Outfit }>(`/outfits/${id}`, { method: 'PATCH', json: changes })).outfit,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: OUTFITS_KEY }),
  });
}

export function useDeleteOutfit() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api<void>(`/outfits/${id}`, { method: 'DELETE' }),
    onSuccess: () => Promise.all([queryClient.invalidateQueries({ queryKey: OUTFITS_KEY }), queryClient.invalidateQueries({ queryKey: ['planner'] })]),
  });
}
