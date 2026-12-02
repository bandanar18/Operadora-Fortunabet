import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Empty, ErrorBox, PageTitle, Spinner } from '../../components/ui';
import { get, post } from '../../lib/api';
import { dateTime } from '../../lib/format';
import { TOPIC_NAMES, type Topic } from '../../portal/catalog';

type PortalRequest = {
  id: string;
  name: string;
  email: string;
  company: string | null;
  phone: string | null;
  topic: Topic;
  message: string;
  created_at: string;
  resolved_at: string | null;
};

export function RequestsPage() {
  const [onlyPending, setOnlyPending] = useState(true);
  const [page, setPage] = useState(1);
  const client = useQueryClient();
  const requests = useQuery({
    queryKey: ['portal-requests', onlyPending, page],
    queryFn: () => get<{ items: PortalRequest[]; hasMore: boolean }>(`/admin/solicitudes?pendientes=${onlyPending}&pagina=${page}`),
  });
  const update = useMutation({
    mutationFn: ({ id, resolved }: { id: string; resolved: boolean }) => post(`/admin/solicitudes/${id}/estado`, { resolved }),
    onSuccess: () => client.invalidateQueries({ queryKey: ['portal-requests'] }),
  });

  return (
    <div className="space-y-4">
      <PageTitle>Solicitudes del portal</PageTitle>
      <p className="text-sm text-slate-600">Consultas enviadas desde las páginas de contacto y soporte de Fortuna.Bet.</p>
      <label className="inline-flex items-center gap-2 text-sm font-medium">
        <input type="checkbox" checked={onlyPending} onChange={(event) => { setOnlyPending(event.target.checked); setPage(1); }} />
        Mostrar solo pendientes
      </label>
      <ErrorBox error={requests.error ?? update.error} />
      {requests.isPending && <Spinner />}
      {requests.data && <>
        {requests.data.items.length === 0 && <Empty>{onlyPending ? 'No hay solicitudes pendientes en esta página.' : 'No hay solicitudes en esta página.'}</Empty>}
        <ul className="grid gap-3">
          {requests.data.items.map((request) => (
            <li className="card p-4 sm:p-5" key={request.id}>
              <details>
                <summary className="cursor-pointer">
                  <span className="font-bold">{TOPIC_NAMES[request.topic] ?? request.topic}</span>
                  <span className={`badge ml-2 ${request.resolved_at ? 'bg-emerald-100 text-emerald-900' : 'bg-amber-100 text-amber-900'}`}>{request.resolved_at ? 'Resuelta' : 'Pendiente'}</span>
                  <span className="mt-1 block break-words text-sm text-slate-600">{request.name} {request.company && `· ${request.company}`} · {dateTime(request.created_at)}</span>
                </summary>
                <div className="mt-4 space-y-3 border-t border-slate-200 pt-4">
                  <p className="whitespace-pre-wrap break-words text-sm">{request.message}</p>
                  <dl className="space-y-1 break-words text-sm text-slate-700">
                    <div><dt className="inline font-semibold">Correo </dt><dd className="inline">{request.email}</dd></div>
                    {request.phone && <div><dt className="inline font-semibold">Teléfono </dt><dd className="inline">{request.phone}</dd></div>}
                    <div><dt className="inline font-semibold">Referencia </dt><dd className="inline font-mono text-xs">{request.id}</dd></div>
                    {request.resolved_at && <div><dt className="inline font-semibold">Resuelta el </dt><dd className="inline">{dateTime(request.resolved_at)}</dd></div>}
                  </dl>
                  <button type="button" className="btn-primary" disabled={update.isPending} onClick={() => update.mutate({ id: request.id, resolved: !request.resolved_at })}>
                    {request.resolved_at ? 'Reabrir solicitud' : 'Marcar como resuelta'}
                  </button>
                </div>
              </details>
            </li>
          ))}
        </ul>
        {(page > 1 || requests.data.hasMore) && (
          <nav className="flex items-center gap-3" aria-label="Páginas de solicitudes">
            <button type="button" className="btn-ghost" disabled={page === 1} onClick={() => setPage(page - 1)}>Anterior</button>
            <span className="text-sm">Página {page}</span>
            <button type="button" className="btn-ghost" disabled={!requests.data.hasMore} onClick={() => setPage(page + 1)}>Siguiente</button>
          </nav>
        )}
      </>}
    </div>
  );
}
