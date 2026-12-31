import React from 'react';
import { ChevronDown } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

interface TicketInfoPopoverProps {
  /** Nome e valor de cada linha; as que não têm valor não aparecem. */
  rows: readonly { label: string; value: string | null | undefined }[];
}

/** «Detalhes» do ticket: o que só se consulta de vez em quando (email, empresa, data…). */
export const TicketInfoPopover: React.FC<TicketInfoPopoverProps> = ({ rows }) => (
  <Popover>
    <PopoverTrigger asChild>
      <button
        type="button"
        className="group inline-flex min-h-6 items-center gap-1 rounded-md font-semibold text-rz-primary hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rz-primary"
      >
        Detalhes
        <ChevronDown
          className="h-3.5 w-3.5 transition-transform group-data-[state=open]:rotate-180 motion-reduce:transition-none"
          aria-hidden="true"
        />
      </button>
    </PopoverTrigger>
    <PopoverContent
      align="start"
      collisionPadding={12}
      aria-label="Detalhes do ticket"
      className="w-[22rem] max-w-[calc(100vw-1.5rem)] rounded-2xl p-4 shadow-rz-pop"
    >
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2.5 text-[13.5px]">
        {rows.map(({ label, value }) =>
          value ? (
            <React.Fragment key={label}>
              <dt className="text-rz-muted">{label}</dt>
              <dd className="font-semibold text-rz-ink [overflow-wrap:anywhere]">{value}</dd>
            </React.Fragment>
          ) : null
        )}
      </dl>
    </PopoverContent>
  </Popover>
);
