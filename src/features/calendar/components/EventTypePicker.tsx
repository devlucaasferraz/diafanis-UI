import { IoChevronDownOutline } from 'react-icons/io5';
import { Button } from '@/features/ui/button';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
} from '@/features/ui/dropdown-menu';
import {
  manualEventTypes,
  eventTypeLabel,
  isManualEventType,
  type ManualEventType,
} from '../event-types';
import { EventTypeIcon } from './EventTypeIcon';
interface Props {
  id: string;
  value: ManualEventType;
  onChange: (value: ManualEventType) => void;
  disabled?: boolean;
}
export function EventTypePicker({ id, value, onChange, disabled }: Props) {
  return (
    <>
      <input type="hidden" name="type" value={value} />
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            id={id}
            type="button"
            variant="outline"
            className="agenda-type-trigger"
            disabled={disabled}
            aria-label={`Tipo: ${eventTypeLabel(value)}`}
          >
            <EventTypeIcon type={value} />
            <span>{eventTypeLabel(value)}</span>
            <IoChevronDownOutline className="ml-auto" aria-hidden="true" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="start"
          collisionPadding={12}
          className="prisma-theme prisma-menu agenda-type-menu"
        >
          <DropdownMenuRadioGroup
            value={value}
            onValueChange={(next) => {
              if (isManualEventType(next)) onChange(next);
            }}
          >
            {manualEventTypes.map((type) => (
              <DropdownMenuRadioItem key={type.value} value={type.value}>
                <EventTypeIcon type={type.value} />
                <span>{type.label}</span>
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  );
}
