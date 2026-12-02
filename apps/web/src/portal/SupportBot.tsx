import { ArrowUpRight, X } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import './support-bot.css';

const TOPICS = [
  { label: 'Jugar una demo', answer: 'Elige una maquinita del catálogo y pulsa «Jugar demo» en su ficha.', to: '/productos#juegos', action: 'Abrir catálogo' },
  { label: 'Recargar créditos', answer: 'Las sesiones nuevas reciben 2.000 créditos ficticios. Dentro de una demo, pulsa «Recargar créditos demo» para reponer el saldo hasta 2.000.', to: '/productos#juegos', action: 'Elegir un juego' },
  { label: 'Ver manuales', answer: 'Para ver el manual y las reglas de un juego, abre su ficha y entra en «Ayuda y documentación». Si buscas el manual de terminales, está en Documentación.', to: '/documentacion', action: 'Ver manual de terminales' },
  { label: 'Contactar soporte', answer: 'Cuéntanos qué juego o terminal estabas usando y qué mensaje apareció en pantalla.', to: '/contacto?interes=soporte', action: 'Abrir formulario de soporte' },
];

function SupportAvatar() {
  const leaf = 'M24 23c-7 0-14-3-14-9 0-5 6-6 8-2 2-4 8-2 7 3l-1 8Z';
  return (
    <svg className="support-bot-avatar" viewBox="0 0 48 48" width="40" height="40" aria-hidden="true" focusable="false">
      <rect width="48" height="48" rx="14" fill="#2b1f10" />
      <g className="support-avatar-clover">
        <path d="M24 24c0 8 3 13 9 16" stroke="#b9802d" strokeWidth="2.8" strokeLinecap="round" fill="none" />
        <path d={leaf} fill="#fff1b5" />
        <path d={leaf} transform="rotate(90 24 23)" fill="#f2cf74" />
        <path d={leaf} transform="rotate(180 24 23)" fill="#c58d35" />
        <path d={leaf} transform="rotate(270 24 23)" fill="#deab50" />
        <g className="support-avatar-eyes" fill="#32200a">
          <ellipse cx="20" cy="22" rx="1.55" ry="2.1" />
          <ellipse cx="28" cy="22" rx="1.55" ry="2.1" />
        </g>
        <path d="M21.5 27c1.4 2 3.6 2 5 0" fill="none" stroke="#32200a" strokeWidth="1.4" strokeLinecap="round" />
      </g>
      <path className="support-avatar-spark" d="M40 6v6m-3-3h6" stroke="#ffe1a9" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

export function SupportBot() {
  const panelId = useId();
  const titleId = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [topic, setTopic] = useState<(typeof TOPICS)[number]>();

  useEffect(() => {
    if (open) closeButton.current?.focus();
  }, [open]);

  function close() {
    setOpen(false);
    trigger.current?.focus();
  }

  return (
    <div className="support-bot" onKeyDown={(event) => {
      if (open && event.key === 'Escape') {
        event.stopPropagation();
        close();
      }
    }}>
      <section className="support-bot-panel" id={panelId} aria-labelledby={titleId} hidden={!open}>
        <header className="support-bot-heading">
          <SupportAvatar />
          <h2 id={titleId}>Asistente Fortuna.Bet</h2>
          <button ref={closeButton} type="button" aria-label="Cerrar asistente" onClick={close}><X size={20} /></button>
        </header>
        <div className="support-bot-body">
          <p>¿En qué te ayudo? Elige un tema.</p>
          <div className="support-bot-topics" role="group" aria-label="Temas de ayuda">
            {TOPICS.map((item) => (
              <button type="button" key={item.label} aria-pressed={topic === item} onClick={() => setTopic(item)}>{item.label}</button>
            ))}
          </div>
          <div aria-live="polite">
            {topic && <div className="support-bot-reply">
              <p>{topic.answer}</p>
              <Link className="portal-text-link" to={topic.to} onClick={() => setOpen(false)}>{topic.action} <ArrowUpRight size={15} aria-hidden="true" /></Link>
            </div>}
          </div>
        </div>
      </section>
      <button ref={trigger} className="support-bot-trigger" type="button" aria-expanded={open} aria-controls={panelId} onClick={() => setOpen(!open)}>
        <SupportAvatar /> Ayuda
      </button>
    </div>
  );
}
