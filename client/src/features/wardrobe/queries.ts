import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import type { Garment, GarmentFields, GarmentTags } from '../../lib/types';

const WARDROBE_KEY = ['wardrobe'] as const;

export function useWardrobe() {
  return useQuery({
    queryKey: WARDROBE_KEY,
    queryFn: async () => (await api<{ items: Garment[] }>('/wardrobe')).items,
  });
}

export interface SaveGarmentInput {
  id?: string;
  fields: GarmentFields & { aiTagged: boolean; removeImage?: boolean };
  photo?: File | null;
}

/** Creates or updates an item. The photo, if any, travels in the same request. */
export function useSaveGarment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, fields, photo }: SaveGarmentInput) => {
      const form = new FormData();
      form.append('data', JSON.stringify(fields));
      if (photo) form.append('image', photo);
      const path = id ? `/wardrobe/${id}` : '/wardrobe';
      return (await api<{ item: Garment }>(path, { method: id ? 'PATCH' : 'POST', form })).item;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: WARDROBE_KEY }),
  });
}

export function useDeleteGarment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api<void>(`/wardrobe/${id}`, { method: 'DELETE' }),
    // Remove it from the grid straight away rather than waiting for a refetch.
    onSuccess: (_result, id) => {
      queryClient.setQueryData<Garment[]>(WARDROBE_KEY, (items) => items?.filter((item) => item.id !== id));
      return queryClient.invalidateQueries({ queryKey: WARDROBE_KEY });
    },
  });
}

export function useTagPhoto() {
  return useMutation({
    mutationFn: async (photo: File) => {
      const form = new FormData();
      form.append('image', photo);
      return (await api<{ tags: GarmentTags }>('/wardrobe/tag', { method: 'POST', form })).tags;
    },
  });
}
