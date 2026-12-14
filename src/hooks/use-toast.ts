import { toast as sonner } from 'sonner';

type ToastProps = {
  title: string;
  description?: string;
  variant?: 'default' | 'destructive';
};

/** Shows a toast (sonner). Kept for existing callers; new code can import `toast` from 'sonner'. */
export function useToast() {
  const toast = ({ title, description, variant }: ToastProps) => {
    if (variant === 'destructive') {
      sonner.error(title, { description });
    } else {
      sonner.success(title, { description });
    }
  };

  return { toast };
}
