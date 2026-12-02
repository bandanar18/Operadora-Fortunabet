import { ArrowUpRight, Download, FileText, Search, X } from 'lucide-react';
import { toDataURL } from 'qrcode';
import { useEffect, useRef, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { Modal, PageTitle } from '../components/ui';
import { COMPLETE_MANUAL, DOCUMENT_BASE, GAME_MANUALS, MANUALS } from './catalog';
import { PageIntro } from './Products';

type Manual = { title: string; file: string };

function useDocumentQr(url: string) {
  const [qr, setQr] = useState('');
  useEffect(() => {
    let current = true;
    toDataURL(new URL(url, window.location.origin).href, { width: 200, margin: 2 })
      .then((src) => { if (current) setQr(src); })
      .catch(() => undefined);
    return () => { current = false; };
  }, [url]);
  return qr;
}

export function DocumentationPage() {
  const { hash } = useLocation();
  return hash.startsWith('#manual-') ? <Navigate to={`/manuales-juegos${hash}`} replace /> : <OperatorDocumentation />;
}

function OperatorDocumentation() {
  const manual = MANUALS.vlt;
  const url = DOCUMENT_BASE + manual.file;
  const qr = useDocumentQr(url);
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (open && dialog.current && !dialog.current.open) dialog.current.showModal();
  }, [open]);

  return (
    <>
      <PageIntro label="Documentación técnica" title="Manual de terminales VLT">
        Consulta cómo preparar el equipo, registrar la actividad de una sesión y atender incidencias de sala.
      </PageIntro>
      <section className="portal-container portal-section portal-docs">
        <article className="portal-doc-combined">
          <span className="portal-quick-icon"><FileText size={24} /></span>
          <div>
            <h2>{manual.title}</h2>
            <p>{manual.description}</p>
            <div className="portal-actions">
              <button type="button" className="portal-button" onClick={() => setOpen(true)}>Ver documento <ArrowUpRight size={17} /></button>
              <a className="portal-button portal-secondary" href={url} download>Descargar PDF <Download size={17} /></a>
            </div>
          </div>
          {qr && <a className="portal-qr" href={url} target="_blank" rel="noopener noreferrer"><img src={qr} width="92" height="92" alt="Código QR del manual VLT" /><small>Escanear PDF</small></a>}
        </article>
      </section>
      <dialog ref={dialog} className="portal-document-dialog" aria-labelledby="document-title" onClose={() => setOpen(false)}>
        {open && <>
          <div className="portal-document-toolbar">
            <div><h2 id="document-title">{manual.title}</h2>
              <a className="portal-text-link" href={url} target="_blank" rel="noopener noreferrer">Abrir PDF en otra pestaña <ArrowUpRight size={15} /></a>
            </div>
            <button className="portal-menu-button" type="button" aria-label="Cerrar documento" onClick={() => dialog.current?.close()}><X size={22} /></button>
          </div>
          <iframe src={url} title={`Vista previa de ${manual.title}`} />
        </>}
      </dialog>
    </>
  );
}

const normalize = (value: string) => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();

export function GameDocumentationPage() {
  const { hash } = useLocation();
  const [query, setQuery] = useState('');
  const [preview, setPreview] = useState<Manual | null>(null);
  const combinedUrl = DOCUMENT_BASE + COMPLETE_MANUAL;
  const qr = useDocumentQr(combinedUrl);
  const manuals = GAME_MANUALS.filter(({ code, name }) => normalize(`${code} ${name}`).includes(normalize(query)));

  useEffect(() => {
    if (hash.startsWith('#manual-')) document.getElementById(hash.slice(1))?.scrollIntoView();
  }, [hash]);

  return (
    <div className="space-y-5">
      <PageTitle>Manuales de los juegos</PageTitle>
      <section className="card flex flex-wrap items-center justify-between gap-4 p-5">
        <div className="space-y-3">
          <h2 className="text-lg font-bold">Guías de la plataforma</h2>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn-ghost" onClick={() => setPreview(MANUALS.general)}>Ver manual de lotería virtual</button>
            <a className="btn-ghost" href={combinedUrl} target="_blank" rel="noopener noreferrer">Abrir PDF combinado <ArrowUpRight size={16} /></a>
            <a className="btn-ghost" href={combinedUrl} download>Descargar PDF combinado <Download size={16} /></a>
          </div>
        </div>
        {qr && <a href={combinedUrl} target="_blank" rel="noopener noreferrer"><img className="rounded" src={qr} width="92" height="92" alt="Código QR del PDF combinado" /></a>}
      </section>
      <label className="flex items-center gap-3">
        <Search size={20} />
        <span className="sr-only">Buscar por nombre o código</span>
        <input className="input" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar manual" />
      </label>
      <ul className="grid gap-3 md:grid-cols-2">
        {manuals.map(({ code, name, file }) => (
          <li key={code} id={`manual-${code}`} className="card flex scroll-mt-36 items-center justify-between gap-3 p-4">
            <button className="min-w-0 cursor-pointer text-left" type="button" onClick={() => setPreview({ title: name, file })}>
              <small className="block text-black/50">{code}</small><strong>{name}</strong>
            </button>
            <a className="btn-ghost shrink-0" href={DOCUMENT_BASE + file} download aria-label={`Descargar manual de ${name}`}><Download size={18} /></a>
          </li>
        ))}
      </ul>
      {manuals.length === 0 && <p role="status">No encontramos manuales para «{query}».</p>}
      <Modal open={!!preview} onClose={() => setPreview(null)} title={preview?.title ?? 'Vista previa'}>
        {preview && <>
          <a className="btn-ghost mb-2" href={DOCUMENT_BASE + preview.file} target="_blank" rel="noopener noreferrer">Abrir PDF en otra pestaña <ArrowUpRight size={16} /></a>
          <iframe className="h-[60dvh] w-full" src={DOCUMENT_BASE + preview.file} title={`Vista previa de ${preview.title}`} />
        </>}
      </Modal>
    </div>
  );
}
