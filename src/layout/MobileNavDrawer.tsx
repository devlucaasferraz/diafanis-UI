import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from '@/features/ui/sheet';
import { ShellNavigation } from './ShellNavigation';
export function MobileNavDrawer({
  isOpen,
  onClose,
}: {
  isOpen: boolean;
  onClose: () => void;
}) {
  return (
    <Sheet open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <SheetContent side="left" className="prisma-theme prisma-mobile-sidebar">
        <SheetHeader className="sr-only">
          <SheetTitle>Navegação</SheetTitle>
          <SheetDescription>Áreas do Diafanís</SheetDescription>
        </SheetHeader>
        <ShellNavigation onNavigate={onClose} />
      </SheetContent>
    </Sheet>
  );
}
