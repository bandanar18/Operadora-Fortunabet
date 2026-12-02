import { Link } from 'react-router-dom';
import { PageTitle } from '../components/ui';

export function GameFaqPage() {
  return (
    <div className="space-y-4">
      <PageTitle>Preguntas sobre los juegos</PageTitle>
      <details open className="card p-4" id="manuales">
        <summary className="cursor-pointer font-bold">¿Dónde encuentro los manuales?</summary>
        <p className="mt-3">Consulta reglas, horarios y propuestas técnicas en los <Link className="font-bold text-oro-400" to="/manuales-juegos">manuales de los juegos</Link>.</p>
      </details>
      <details className="card p-4" id="resultados">
        <summary className="cursor-pointer font-bold">¿Cómo consulto un resultado?</summary>
        <p className="mt-3">Elige el juego y el rango de fechas en <Link className="font-bold text-oro-400" to="/resultados">Resultados</Link>. Los sorteos verificables incluyen los datos necesarios para comprobarlos.</p>
      </details>
      <details className="card p-4" id="horarios">
        <summary className="cursor-pointer font-bold">¿Dónde se muestran los horarios?</summary>
        <p className="mt-3">En <Link className="font-bold text-oro-400" to="/jugar">Lotería</Link>, selecciona el juego para consultar sus próximos sorteos en hora de Caracas.</p>
      </details>
      <details className="card p-4" id="moneda">
        <summary className="cursor-pointer font-bold">¿Cómo consulto mi saldo?</summary>
        <p className="mt-3">La <Link className="font-bold text-oro-400" to="/billetera">billetera</Link> separa los saldos ficticios en bolívares y USDT.</p>
      </details>
      <details className="card p-4" id="edad">
        <summary className="cursor-pointer font-bold">¿Quién puede jugar?</summary>
        <p className="mt-3">El registro está limitado a mayores de 18 años. Puedes gestionar la autoexclusión desde <Link className="font-bold text-oro-400" to="/cuenta">Mi cuenta</Link>.</p>
      </details>
    </div>
  );
}
