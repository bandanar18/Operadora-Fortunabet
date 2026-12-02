import { ArrowRight, ArrowUpRight, BookOpen, CheckCircle2, ChevronDown, ClipboardList, Headphones, LifeBuoy, MessageCircle, Monitor, Send } from 'lucide-react';
import { useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { ApiError, post } from '../lib/api';
import { usePlatform } from '../lib/queries';
import { OPERATOR_TOPICS, TOPIC_NAMES, type OperatorTopic } from './catalog';
import { PageIntro, PortalCallout } from './Products';

const FAQ_CATEGORIES = ['Todas', 'Comercial', 'Productos', 'Soporte', 'Operación'] as const;
type Category = (typeof FAQ_CATEGORIES)[number];

const FAQ: { id: string; category: Exclude<Category, 'Todas'>; question: string; answer: ReactNode }[] = [
  { id: 'que-es', category: 'Comercial', question: '¿En qué se especializa la operadora?', answer: 'Fortuna.Bet presenta una propuesta de maquinitas de videolotería para salas y puntos de atención.' },
  { id: 'demostracion', category: 'Comercial', question: '¿Cómo solicito una demostración?', answer: <>Abre <Link to="/contacto?interes=demo">Contacto</Link> e indica qué equipo, tipo de sala o procedimiento quieres evaluar. Recibirás una referencia al enviar la solicitud.</> },
  { id: 'productos', category: 'Productos', question: '¿Qué incluye la ficha de una terminal?', answer: <>La <Link to="/productos/vlt">ficha VLT</Link> presenta las características previstas, el flujo de sala y el acceso al manual técnico. El equipo está en etapa de evaluación.</> },
  { id: 'juegos', category: 'Productos', question: '¿Cómo pruebo las maquinitas?', answer: <>Entra al <Link to="/productos#juegos">catálogo de juegos</Link> y abre una maquinita. La sesión demo comparte sus propios créditos ficticios entre juegos.</> },
  { id: 'retener', category: 'Productos', question: '¿Cómo funciona Retener?', answer: 'En las tragamonedas, pulsa Retener debajo de los rodillos que quieres dejar quietos durante el próximo giro manual. Al aparecer el resultado se libera la selección. El motor determina los símbolos y premios de todos los rodillos.' },
  { id: 'manuales', category: 'Productos', question: '¿Dónde descargo el manual de terminales?', answer: <>Puedes consultar el <Link to="/documentacion">manual VLT</Link> en pantalla, descargarlo en PDF o abrirlo con el código QR.</> },
  { id: 'operacion', category: 'Operación', question: '¿Qué se revisa antes de abrir una sesión?', answer: <>La <Link to="/productos/vlt?vista=operacion">guía de operación</Link> indica cómo verificar la identificación del equipo, su conectividad, los accesos y el catálogo previsto.</> },
  { id: 'incidencias', category: 'Soporte', question: '¿Qué información incluyo al reportar una incidencia?', answer: <>Indica la terminal o sala, la fecha y hora, el paso que estabas realizando y el mensaje mostrado. Incluye la referencia de la sesión si está disponible. Usa el <Link to="/contacto?interes=soporte">formulario de soporte</Link>.</> },
];

export function FaqPage() {
  const { hash } = useLocation();
  const [category, setCategory] = useState<Category>('Todas');
  const visible = FAQ.filter((item) => category === 'Todas' || category === item.category);
  return (
    <>
      <PageIntro label="Centro de ayuda" title="Preguntas frecuentes">
        Consulta cómo evaluar una terminal VLT, descargar el manual y solicitar asistencia para tu sala.
      </PageIntro>
      <section className="portal-container portal-section portal-faq">
        <div className="portal-filters" role="group" aria-label="Categoría">
          {FAQ_CATEGORIES.map((item) => <button key={item} type="button" aria-pressed={category === item} onClick={() => setCategory(item)}>{item}</button>)}
        </div>
        <div className="portal-accordion">
          {visible.map(({ id, category: group, question, answer }) => (
            <details key={id} id={id} open={hash === `#${id}`}>
              <summary><span><small>{group}</small><strong>{question}</strong></span><ChevronDown size={20} /></summary>
              <div>{answer}</div>
            </details>
          ))}
        </div>
      </section>
      <PortalCallout title="¿Necesitas ayuda con otra consulta?" text="Describe el producto y el paso que estabas realizando para que podamos revisar tu solicitud." action="Contactar soporte" to="/contacto?interes=soporte" />
    </>
  );
}

export function SupportPage() {
  const channels = [
    { icon: LifeBuoy, title: 'Incidencias de sala', text: 'Reporta problemas con la terminal, su conectividad o el registro de una sesión de prueba.', to: '/contacto?interes=soporte', action: 'Reportar incidencia' },
    { icon: Monitor, title: 'Consultas técnicas', text: 'Consulta el manual de puesta en marcha, operación y cierre de sesiones.', to: '/documentacion', action: 'Consultar documentación' },
    { icon: ClipboardList, title: 'Evaluación de terminales', text: 'Solicita una demostración para revisar el flujo previsto para tu sala.', to: '/contacto?interes=demo', action: 'Solicitar demostración' },
  ];
  return (
    <>
      <PageIntro label="Soporte" title="Soporte de terminales VLT">
        Reporta una incidencia o consulta cómo preparar, iniciar y cerrar una sesión de prueba.
      </PageIntro>
      <section className="portal-container portal-section">
        <div className="portal-doc-grid portal-support-grid">
          {channels.map(({ icon: Icon, title, text, to, action }) => (
            <article key={title} className="portal-doc-card">
              <Icon size={27} /><h2>{title}</h2><p>{text}</p>
              <Link className="portal-text-link" to={to}>{action} <ArrowRight size={17} /></Link>
            </article>
          ))}
        </div>
        <div className="portal-guidance">
          <h2>Antes de enviar una incidencia</h2>
          <ol className="portal-steps">
            <li>Identifica la sala y la terminal. Copia el mensaje que aparece en pantalla.</li>
            <li>Anota la fecha, la hora en Caracas y la referencia de la sesión, si está disponible.</li>
            <li>Describe los pasos para reproducir el problema. Omite contraseñas, tarjetas y documentos personales.</li>
          </ol>
          <Link className="portal-text-link" to="/faq#incidencias">Ir a preguntas frecuentes <ArrowUpRight size={16} /></Link>
        </div>
      </section>
    </>
  );
}

function isTopic(value: string | null): value is OperatorTopic {
  return OPERATOR_TOPICS.some((topic) => topic === value);
}

export function ContactPage() {
  const [params] = useSearchParams();
  const whatsapp = usePlatform().data?.contactWhatsapp;
  const interest = params.get('interes');
  return (
    <>
      <PageIntro label="Contacto" title="Hablemos de tus terminales">
        Solicita una demostración de VLT o envía una consulta de operación y soporte.
      </PageIntro>
      <div className="portal-container portal-section portal-contact-grid">
        <ContactForm key={interest} interest={isTopic(interest) ? interest : 'demo'} />
        <aside className="portal-contact-aside">
          <Headphones size={28} />
          <h2>¿Qué necesitas resolver?</h2>
          <p>Si reportas una incidencia, indica qué terminal o pantalla estabas usando y los pasos que seguiste.</p>
          {whatsapp && <a className="portal-resource-link" href={`https://wa.me/${whatsapp}`} target="_blank" rel="noopener noreferrer"><MessageCircle size={21} /><span>WhatsApp comercial<small>Escribir a Fortuna.Bet</small></span></a>}
          <Link className="portal-resource-link" to="/soporte"><LifeBuoy size={21} /><span>Centro de soporte<small>Orientación para enviar incidencias</small></span></Link>
          <Link className="portal-resource-link" to="/documentacion"><BookOpen size={21} /><span>Manual VLT<small>Guía de operación de la terminal</small></span></Link>
        </aside>
      </div>
    </>
  );
}

function ContactForm({ interest }: { interest: OperatorTopic }) {
  const request = useRef<{ id: string; payload: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [receipt, setReceipt] = useState<string | null>(null);
  const [error, setError] = useState('');
  const receiptHeading = useRef<HTMLHeadingElement>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(event.currentTarget);
    const name = String(data.get('name')).trim();
    const company = String(data.get('company')).trim();
    const phone = String(data.get('phone')).trim();
    const email = String(data.get('email')).trim();
    const message = String(data.get('message')).trim();
    if (name.length < 2 || message.length < 10) {
      setError('Escribe tu nombre y un mensaje de al menos 10 caracteres.');
      return;
    }
    const payload = { name, email, topic: data.get('topic'), message, ...(company && { company }), ...(phone && { phone }) };
    const serialized = JSON.stringify(payload);
    setBusy(true);
    setError('');
    try {
      if (request.current?.payload !== serialized) request.current = { id: crypto.randomUUID(), payload: serialized };
      const result = await post<{ id: string }>('/portal/solicitudes', { ...payload, id: request.current.id });
      setReceipt(result.id);
      requestAnimationFrame(() => receiptHeading.current?.focus());
    } catch (cause) {
      setError(cause instanceof ApiError && cause.status === 429
        ? 'Has hecho varios intentos. Espera un minuto y vuelve a enviar la solicitud.'
        : cause instanceof ApiError && cause.status === 400
          ? 'Revisa el nombre, el correo, el teléfono y el mensaje.'
          : 'No pudimos guardar tu solicitud. Tus datos siguen en el formulario. Inténtalo de nuevo.');
    } finally {
      setBusy(false);
    }
  }

  if (receipt) {
    return (
      <div className="portal-contact-form portal-contact-success">
        <CheckCircle2 size={32} />
        <h2 ref={receiptHeading} tabIndex={-1}>Solicitud registrada</h2>
        <p>Conserva esta referencia para consultar tu solicitud.</p>
        <code>{receipt}</code>
        <button className="portal-button portal-secondary" type="button" onClick={() => { request.current = null; setReceipt(null); }}>Enviar otra solicitud</button>
      </div>
    );
  }

  return (
    <form className="portal-contact-form" onSubmit={submit} aria-busy={busy}>
      <h2>Enviar una solicitud</h2>
      <fieldset disabled={busy}>
        <label>Nombre<input name="name" autoComplete="name" required minLength={2} maxLength={100} /></label>
        <label>Empresa <span>(opcional)</span><input name="company" autoComplete="organization" maxLength={120} /></label>
        <label>Correo electrónico<input name="email" type="email" autoComplete="email" required maxLength={254} /></label>
        <label>Teléfono <span>(opcional)</span><input name="phone" type="tel" autoComplete="tel" minLength={6} maxLength={35} /></label>
        <label className="portal-field-wide">Interés principal<select name="topic" defaultValue={interest}>{OPERATOR_TOPICS.map((topic) => <option key={topic} value={topic}>{topic === 'demo' ? 'Demostración de terminales' : TOPIC_NAMES[topic]}</option>)}</select></label>
        <label className="portal-field-wide">Mensaje<textarea name="message" rows={5} required minLength={10} maxLength={2000} placeholder="Cuéntanos qué necesitas revisar." /></label>
      </fieldset>
      <p>El equipo de Fortuna.Bet usará estos datos para atender tu solicitud.</p>
      {error && <p className="portal-form-error" role="alert">{error}</p>}
      <button className="portal-button" type="submit" disabled={busy}>{busy ? 'Guardando solicitud…' : 'Enviar solicitud'} <Send size={17} /></button>
    </form>
  );
}
