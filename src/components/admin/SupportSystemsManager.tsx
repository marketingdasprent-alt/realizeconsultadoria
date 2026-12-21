import React, { useState } from 'react';
import { Loader2, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useSupportOptions } from '@/modules/support/hooks/useSupportOptions';
import {
  useSupportSystemActions,
  useSupportSystems,
} from '@/modules/support/hooks/useSupportSystems';
import type { SupportSystem } from '@/modules/support/services/supportSystemsService';
import { SystemRow } from './support-systems/SystemRow';

/**
 * Sistemas de suporte (WeGest, UseAuto, Realize…): quem abre um pedido a uma equipa escolhe o
 * sistema do problema, e quem trata filtra por ele. Cada equipa tem a sua lista.
 */
export const SupportSystemsManager: React.FC = () => {
  const { systems, isLoading, isError } = useSupportSystems();
  const actions = useSupportSystemActions();
  // A mesma consulta do formulário de novo pedido (equipas ativas).
  const options = useSupportOptions();
  const departments = options.data?.departments ?? [];
  const [name, setName] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [adding, setAdding] = useState(false);
  // Uma troca de ordem de cada vez: cliques seguidos gravavam por cima uns dos outros.
  const [moving, setMoving] = useState(false);
  const move = async (items: SupportSystem[], index: number, direction: -1 | 1) => {
    setMoving(true);
    await actions.move(items, index, direction);
    setMoving(false);
  };
  const target = departmentId || departments[0]?.id || '';

  const add = async () => {
    if (!name.trim() || !target) return;
    setAdding(true);
    const inTeam = systems.filter(s => s.department_id === target);
    const next = Math.max(0, ...inTeam.map(s => s.sort_order)) + 1;
    if (await actions.create(name, target, next)) setName('');
    setAdding(false);
  };

  // Equipas com sistemas, pela ordem das equipas; os de equipas desativadas ficam num grupo à parte
  // (para se poderem mudar ou apagar).
  const activeIds = new Set(departments.map(dept => dept.id));
  const groups = [
    ...departments.map(dept => ({
      key: dept.id,
      title: dept.name,
      items: systems.filter(s => s.department_id === dept.id),
    })),
    {
      key: 'inactive',
      title: 'Equipas desativadas',
      items: systems.filter(s => !activeIds.has(s.department_id)),
    },
  ].filter(group => group.items.length > 0);

  return (
    <Card className="shadow-card">
      <CardHeader>
        <CardTitle className="font-display text-xl">Sistemas de Suporte</CardTitle>
        <CardDescription>Escolhem-se no novo pedido, por equipa.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="flex flex-col gap-2 sm:flex-row">
          <Input
            placeholder="Novo sistema…"
            value={name}
            onChange={event => setName(event.target.value)}
            onKeyDown={event => event.key === 'Enter' && void add()}
            maxLength={80}
            disabled={adding}
            className="flex-1"
            aria-label="Nome do novo sistema"
          />
          <Select value={target} onValueChange={setDepartmentId}>
            <SelectTrigger className="sm:w-56" aria-label="Equipa do sistema">
              <SelectValue placeholder="Equipa" />
            </SelectTrigger>
            <SelectContent>
              {departments.map(dept => (
                <SelectItem key={dept.id} value={dept.id}>
                  {dept.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            variant="gold"
            onClick={() => void add()}
            disabled={adding || !name.trim() || !target}
          >
            {adding ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
            Adicionar
          </Button>
        </div>

        {isLoading || options.isLoading ? (
          <Loader2 className="mx-auto h-6 w-6 animate-spin text-muted-foreground" />
        ) : isError ? (
          <p className="text-sm text-destructive">Não foi possível carregar os sistemas.</p>
        ) : !groups.length ? (
          <p className="py-6 text-center text-sm text-muted-foreground">Ainda não há sistemas.</p>
        ) : (
          groups.map(({ key, title, items }) => (
            <section key={key} className="overflow-hidden rounded-lg border">
              <h3 className="bg-muted/50 px-3 py-2 text-sm font-semibold">{title}</h3>
              <ul className="divide-y">
                {items.map((system, index) => (
                  <SystemRow
                    key={system.id}
                    system={system}
                    isFirst={index === 0 || moving}
                    isLast={index === items.length - 1 || moving}
                    onMove={direction => void move(items, index, direction)}
                    onRename={value => actions.rename(system, value)}
                    onToggle={() => void actions.toggle(system)}
                    onRemove={() => actions.remove(system)}
                  />
                ))}
              </ul>
            </section>
          ))
        )}
      </CardContent>
    </Card>
  );
};
