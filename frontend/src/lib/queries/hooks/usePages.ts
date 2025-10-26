import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "../queryClient";
import { useAuthStore } from "@/lib/stores/auth.store";
import { CreatePageRequest, pagesApi, UpdatePageRequest } from "@/lib/api/endpoints/pages.api";

export function useMyPage() {
  const { page, setPage } = useAuthStore();

  return useQuery({
    queryKey: queryKeys.pages.me,
    queryFn: async () => {
      const data = await pagesApi.getMe();
      setPage(data);
      return data;
    },
    enabled: !page,
    staleTime: 10 * 60 * 1000, // 10 minutes
  });
}

export function useCreatePage() {
  const queryClient = useQueryClient();
  const { setPage } = useAuthStore();

  return useMutation({
    mutationFn: (data: CreatePageRequest) => pagesApi.create(data),
    onSuccess: (page) => {
      setPage(page);
      queryClient.setQueryData(queryKeys.pages.me, page);
    },
  });
}

export function useUpdatePage() {
  const queryClient = useQueryClient();
  const { updatePage } = useAuthStore();

  return useMutation({
    mutationFn: (data: UpdatePageRequest) => pagesApi.update(data),
    onSuccess: (page) => {
      updatePage(page);
      queryClient.setQueryData(queryKeys.pages.me, page);
      queryClient.invalidateQueries({
        queryKey: queryKeys.pages.detail(page.username),
      });
    },
  });
}

export function useUploadAvatar() {
  const queryClient = useQueryClient();
  const { updatePage } = useAuthStore();

  return useMutation({
    mutationFn: (file: File) => pagesApi.uploadAvatar(file),
    onSuccess: (page) => {
      updatePage({ avatar_url: page.avatar_url });
      queryClient.setQueryData(queryKeys.pages.me, page);
      queryClient.invalidateQueries({
        queryKey: queryKeys.pages.detail(page.username),
      });
    },
  });
}

export function useDeleteAvatar() {
  const queryClient = useQueryClient();
  const { updatePage } = useAuthStore();

  return useMutation({
    mutationFn: () => pagesApi.deleteAvatar(),
    onSuccess: (page) => {
      updatePage({ avatar_url: null });
      queryClient.setQueryData(queryKeys.pages.me, page);
      queryClient.invalidateQueries({
        queryKey: queryKeys.pages.detail(page.username),
      });
    },
  });
}

export function usePageByUsername(username: string) {
  return useQuery({
    queryKey: queryKeys.pages.detail(username),
    queryFn: () => pagesApi.getByUsername(username),
    enabled: !!username,
  });
}

export function useCheckUsername(username: string) {
  return useQuery({
    queryKey: ["pages", "check", username],
    queryFn: () => pagesApi.checkUsername(username),
    enabled: username.length >= 3,
    staleTime: 30000, // 30 seconds
  });
}

export function useSearchPages(
  query: string,
  filters?: { limit?: number; offset?: number }
) {
  return useQuery({
    queryKey: queryKeys.pages.search(query, filters),
    queryFn: () => pagesApi.search(query, filters),
    enabled: query.length > 0,
  });
}
