import { useAuthStore } from "./auth.store";
import { useUIStore } from "./ui.store";
// Convenience hooks
export const useAuth = () => {
  const { token, user, page, isAuthenticated, isLoading } = useAuthStore();
  return { token, user, page, isAuthenticated, isLoading };
};

export const useToast = () => {
  const { addToast } = useUIStore();

  return {
    toast: (props: {
      title: string;
      description?: string;
      variant?: "success" | "error" | "warning" | "info";
    }) => {
      addToast({
        type: props.variant || "info",
        title: props.title,
        description: props.description,
      });
    },
    success: (title: string, description?: string) => {
      addToast({ type: "success", title, description });
    },
    error: (title: string, description?: string) => {
      addToast({ type: "error", title, description });
    },
    warning: (title: string, description?: string) => {
      addToast({ type: "warning", title, description });
    },
  };
};
